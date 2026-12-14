# Create your views here.
import logging

import pandas as pd
from django.http import JsonResponse, HttpResponse
from rest_framework.decorators import api_view
from rest_framework.exceptions import ParseError

from heuristic.MachineLearning.Converter import convert_tolist, convert_tolist_1d
from heuristic.MachineLearning.HeuristicEnums import HeuristicType
from heuristic.MachineLearning.KMeans import compute_kmeans
from heuristic.MachineLearning.PCA import compute_pca
from heuristic.ClassCollection.MachineLearningResponse import Response

from heuristic.Kegg.DatabaseInteraction import database_interaction


logger = logging.getLogger(__name__)

MAX_CLUSTER_SIZE = 1000


def _parse_cluster_size(value):
    try:
        size = int(value)
    except (TypeError, ValueError):
        raise ParseError({"details": "clusterSize must be an integer."})
    if not 1 <= size <= MAX_CLUSTER_SIZE:
        raise ParseError({"details": "clusterSize must be between 1 and %d." % MAX_CLUSTER_SIZE})
    return size


def _read_csv_upload(request, field):
    upload = request.FILES.get(field)
    if upload is None:
        raise ParseError({"details": "Missing uploaded file '%s'." % field})
    try:
        return pd.read_csv(upload)
    except Exception:
        logger.exception("Could not parse uploaded CSV '%s'", field)
        raise ParseError({"file": getattr(upload, "name", None), "details": "The file is not a valid CSV."})


@api_view(['POST'])
def receive_files(request):
    cluster_size = _parse_cluster_size(request.data.get("clusterSize"))
    data_frame = _read_csv_upload(request, "dataset")
    file_name = request.data.get("fileName")
    try:
        response = Response()
        clustering_type = request.data.get("clustering")
        # preprocessing
        data_frame = data_frame.fillna(0)
        # to get connections between ec or compounds with the target
        if request.data.get("fileType") != "Other Files":
            # since clustering will be specified in row two, it should be skipped
            row_start = 0 if clustering_type == "auto" else 1
            for index in range(1, data_frame.shape[1]):
                response.add_target_feature_connection(convert_tolist_1d(data_frame.iloc[row_start:, index]))
        # transpose the input file
        data_frame = data_frame.set_index(data_frame.columns[0]).T.rename_axis("Target/Features").reset_index()
        #
        column_list = [data_frame.columns[0]] if clustering_type == "auto" else [data_frame.columns[0],
                                                                                 data_frame.columns[1]]
        feature_matrix = data_frame.drop(columns=column_list)
        feature_matrix.dropna(how="all", axis=1)
        target = data_frame[data_frame.columns[0]]
        user_defined_labels = [] if clustering_type == "auto" else data_frame.iloc[:, 1]
        pca = compute_pca(feature_matrix, target)
        response.add(HeuristicType.dimensionalityReduction, pca)
        kmeans = compute_kmeans(pca.get("narrow_matrix")[0], pca.get("narrow_matrix")[1], cluster_size,
                                clustering_type == "auto", user_defined_labels)
        response.add(HeuristicType.clustering, kmeans)
        return JsonResponse(response.get_response_body())
    except Exception:
        logger.exception("Dimensionality reduction failed for %s", file_name)
        raise ParseError({"file": file_name, "details": "The dataset could not be processed."})


@api_view(['POST'])
def cluster(request):
    cluster_size = _parse_cluster_size(request.data.get("clusterSize"))
    try:
        component1 = request.data.get("component1")
        component2 = request.data.get("component2")
        if not component1 or not component2 or len(component1) != len(component2):
            raise ParseError({"details": "component1 and component2 must be non-empty lists of equal length."})
        response = Response()
        kmeans = compute_kmeans(component1, component2, cluster_size, True, [])
        response.add(HeuristicType.clustering, kmeans)
        return JsonResponse(response.get_response_body())
    except ParseError:
        raise
    except Exception:
        logger.exception("Clustering failed")
        raise ParseError({"details": "Clustering failed."})


@api_view(['POST'])
def pathway_finder(request):
    data_frame = _read_csv_upload(request, "data")
    try:
        links = database_interaction(data_frame)
        return JsonResponse(links)
    except Exception:
        logger.exception("KEGG pathway lookup failed")
        raise ParseError({"file": request.FILES["data"].name, "details": "The EC numbers could not be processed."})


@api_view(['GET'])
def hello(request):
    return HttpResponse("Hello, world!")
