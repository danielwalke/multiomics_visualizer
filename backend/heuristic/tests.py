"""End-to-end API tests: real multipart uploads of the repository's sample
datasets through the URL router, views, pandas/scikit-learn pipeline and the
KEGG database, asserting on the JSON the frontend consumes."""
import io
import os

from django.test import TestCase, override_settings
from rest_framework.test import APIClient

REPO_ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
BASE = "/multiomics_upload/"


def sample(name):
    with open(os.path.join(REPO_ROOT, name), "rb") as handle:
        return io.BytesIO(handle.read())


def upload(content, name="data.csv"):
    buf = io.BytesIO(content) if isinstance(content, bytes) else content
    buf.name = name
    return buf


class ReduceDimensionAndClusterTests(TestCase):
    def setUp(self):
        self.client = APIClient()

    def post(self, **overrides):
        payload = {"dataset": upload(sample("Proteome.csv"), "Proteome.csv"), "clusterSize": 3,
                   "clustering": "auto", "fileType": "Other Files", "fileName": "Proteome.csv"}
        payload.update(overrides)
        return self.client.post(BASE + "reduceDimensionAndCluster/", payload, format="multipart")

    def test_manual_clustering_with_sample_files(self):
        # the sample files carry user-defined labels in their second row
        for name in ("Proteome.csv", "Metabolome.csv", "Genome.csv", "Medical Parameters.csv"):
            response = self.post(clustering="manual", dataset=upload(sample(name), name), fileName=name)
            self.assertEqual(response.status_code, 200, (name, response.content))
            text = str(response.json())
            self.assertIn("P02_T", text, name)
            self.assertIn("Cancer Patient", text, name)

    def test_malformed_csv_is_rejected_cleanly(self):
        # a row with more fields than the header yields non-numeric data
        bad = b"feature,S1,S2,S3\n,a,a,b\nF1,1,2,3\nF2, and x,1,2,3\n"
        response = self.post(clustering="manual", dataset=upload(bad))
        self.assertEqual(response.status_code, 400)

    def test_auto_clustering_returns_centroids_and_labels(self):
        rows = ["feature," + ",".join("S%d" % i for i in range(8))]
        for f in range(5):
            rows.append("F%d," % f + ",".join(str((i * (f + 1)) % 7 + (i // 4) * 5) for i in range(8)))
        csv = ("\n".join(rows) + "\n").encode()
        response = self.post(dataset=upload(csv), clustering="auto", clusterSize=2)
        self.assertEqual(response.status_code, 200, response.content)
        body = response.json()
        self.assertIn("centroids", str(body))
        self.assertIn("labels", str(body))

    def test_missing_file_is_a_clean_400(self):
        response = self.client.post(BASE + "reduceDimensionAndCluster/", {"clusterSize": 3}, format="multipart")
        self.assertEqual(response.status_code, 400)

    def test_invalid_cluster_size_rejected(self):
        for bad in ("abc", "0", "-4", "100000000"):
            self.assertEqual(self.post(clusterSize=bad, clustering="manual", dataset=upload(sample("Proteome.csv"))).status_code, 400, bad)

    def test_garbage_file_does_not_leak_internals(self):
        response = self.post(dataset=upload(b"\x00\x01\x02not,a\ncsv"))
        self.assertEqual(response.status_code, 400)
        body = response.content.decode()
        self.assertNotIn("Traceback", body)
        self.assertNotIn(REPO_ROOT, body)

    def test_get_not_allowed(self):
        self.assertEqual(self.client.get(BASE + "reduceDimensionAndCluster/").status_code, 405)


class ClusterTests(TestCase):
    def setUp(self):
        self.client = APIClient()

    def test_cluster_roundtrip(self):
        response = self.client.post(BASE + "cluster/", {
            "component1": [0.0, 0.1, 5.0, 5.1, 9.0, 9.2], "component2": [0.0, 0.2, 5.0, 5.2, 9.0, 9.1],
            "clusterSize": 3}, format="json")
        self.assertEqual(response.status_code, 200, response.content)
        self.assertIn("labels", str(response.json()))

    def test_bad_input(self):
        for payload in ({"clusterSize": 2}, {"component1": [1, 2], "component2": [1], "clusterSize": 2},
                        {"component1": [1, 2], "component2": [1, 2], "clusterSize": "x"}):
            self.assertEqual(self.client.post(BASE + "cluster/", payload, format="json").status_code, 400, payload)


class KeggPathwayTests(TestCase):
    def setUp(self):
        self.client = APIClient()

    def test_pathway_for_sample_ec_file(self):
        response = self.client.post(BASE + "keggPathway/",
                                    {"data": upload(sample("EC file.csv"), "EC file.csv")}, format="multipart")
        self.assertEqual(response.status_code, 200, response.content)
        self.assertTrue(response.json())

    def test_unknown_ec_number_is_skipped(self):
        response = self.client.post(BASE + "keggPathway/",
                                    {"data": upload(b"EC-Nummer\n99.99.99.99;\n", "ec.csv")}, format="multipart")
        self.assertEqual(response.status_code, 200, response.content)

    def test_missing_file(self):
        self.assertEqual(self.client.post(BASE + "keggPathway/", {}, format="multipart").status_code, 400)


class HealthAndSecurityTests(TestCase):
    def test_hello(self):
        self.assertEqual(APIClient().get(BASE + "hello/").content, b"Hello, world!")

    def test_cors_not_wildcard(self):
        response = APIClient().get(BASE + "hello/", HTTP_ORIGIN="https://evil.example")
        self.assertNotIn("access-control-allow-origin", {k.lower() for k in response.headers})

    def test_cors_allows_configured_origin(self):
        response = APIClient().get(BASE + "hello/", HTTP_ORIGIN="https://mdoa-tools.bi.denbi.de")
        self.assertEqual(response.headers.get("access-control-allow-origin"), "https://mdoa-tools.bi.denbi.de")

    def test_secret_key_not_hardcoded(self):
        from django.conf import settings
        self.assertNotIn("2oba5uz", settings.SECRET_KEY)

    def test_untrusted_host_rejected(self):
        self.assertEqual(APIClient().get(BASE + "hello/", HTTP_HOST="evil.example").status_code, 400)
