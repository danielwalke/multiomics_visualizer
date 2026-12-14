from sklearn import decomposition
from sklearn.preprocessing import StandardScaler

import pandas as pd

from heuristic.MachineLearning.Converter import convert_tolist

dimension_size = 50;


def compute_pca(feature_matrix, target):
    """
    Compute PCA on the given feature matrix
    :param feature_matrix: features of the uploaded CSV
    :param target: Target variable in the uploaded CSV
    :return: Target name (vector), narrow Matrix, feature name (vector), loading matrix, variance ratio
    """
    # recent scikit-learn rejects mixed-type column names and non-numeric cells
    # (sample data also contains duplicate feature names, so hand plain numpy to sklearn)
    feature_names = [str(name) for name in feature_matrix.columns]
    values = feature_matrix.apply(pd.to_numeric, errors="raise").to_numpy(dtype=float)
    # following three steps are to standardise the features
    standardise = StandardScaler();
    scaled_data = standardise.fit_transform(values)
    # scaled_data = feature_matrix;
    # PCA
    pca = decomposition.PCA(n_components=dimension_size if(dimension_size < min(values.shape)) else min(values.shape));
    reduced_dimensionality_matrix = convert_tolist(pca.fit_transform(scaled_data).T);
    loading_matrix = convert_tolist(pca.components_)
    variance_ratio = list(map(lambda num: round(num*100, 2), pca.explained_variance_ratio_));
    return {
        "target": list(map(lambda targetString: targetString.strip(), target)),
        "narrow_matrix": reduced_dimensionality_matrix,  # reduced_dimensionality_matrix
        "features": [name.strip() for name in feature_names],
        "loadings_matrix": loading_matrix,
        "variance_ratio": variance_ratio,
        "featureCount": len(feature_names)
    }
