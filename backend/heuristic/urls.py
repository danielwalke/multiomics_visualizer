from django.urls import path

from . import views

urlpatterns = [
    path('reduceDimensionAndCluster/', views.receive_files, name='file_receiver'),
    path('cluster/', views.cluster, name="cluster"),
    path('keggPathway/', views.pathway_finder, name="pathway_finder"),
    path('hello/', views.hello, name="hello"),
]
