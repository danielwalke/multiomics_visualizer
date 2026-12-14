# Multiomics Visualizer

Clustering and visualization of multiple omics layers.

Upload up to five omics datasets (e.g. proteome, metabolome, genome, medical parameters), reduce each to
principal components, cluster the samples, and explore the layers as interactive 2D score/loading plots or as a
circular multilayer 3D network. An optional list of EC numbers can be linked to compounds through the KEGG
database to draw connections between layers.

## Contributors

| Role | Name |
| --- | --- |
| Initial core contribution | **Prasanna Ramesh** |
| Further contributions | **Daniel Walke** ([@danielwalke](https://github.com/danielwalke)) |

See [CONTRIBUTORS.md](CONTRIBUTORS.md). Released under the [MIT License](LICENSE).

## Repository layout

```
backend/    Django + Django REST Framework API (PCA, K-Means, KEGG lookup)
frontend/   React 16 single-page app, built with Vite (MobX state, D3 2D plots, three.js 3D view)
e2e/        Playwright end-to-end tests that drive the browser against the real backend
*.csv       Sample datasets (Genome, Metabolome, Proteome, Medical Parameters, EC file)
docker-compose.yml, server/   Container and proxy configuration
```

### How it fits together

```
 Browser (React/MobX) --multipart POST--> Django API --pandas/scikit-learn--> JSON
        |  d3 (2D), three.js (3D)             |  PCA (StandardScaler + PCA, up to 50 components)
        |                                      |  K-Means on the first two components
        +-- KEGG links <-- /keggPathway/ ------+  EC number -> compound links from a bundled KEGG extract (SQLite)
```

## Input data format

Each omics layer is one CSV file, **features in rows, samples in columns**:

```
,P02_T,P03_T,P21_C,...        <- header: sample names (first cell empty)
,Cancer Patient,Cancer Patient,Non-cancer Patient,...   <- optional label row (for "Manual" clustering)
alanyl-tRNA synthetase,0.44,0.43,0.41,...               <- feature name, then one value per sample
```

* **Auto** clustering: no label row; samples are grouped with K-Means.
* **Manual** clustering: the second row holds your own group labels, which are used instead of K-Means.
* Values must be numeric (empty cells are treated as 0). Quote feature names that contain commas.
* The optional **EC collection** file has a single column of `;`-separated EC numbers (see `EC file.csv`).

The `Genome.csv`, `Metabolome.csv`, `Proteome.csv` and `Medical Parameters.csv` samples use the *Manual* format.
The **Demo** button on the home page loads a built-in example without uploading anything.

## Getting started

Requirements: Python 3.10+ (tested 3.12), Node.js 18+.

### Backend

```bash
cd backend
python -m venv venv && source venv/bin/activate        # Windows: venv\Scripts\activate
pip install -r requirements.txt
export DJANGO_DEBUG=1                                   # Windows PowerShell: $env:DJANGO_DEBUG = "1"
python manage.py migrate
python manage.py runserver 127.0.0.1:8000
```

### Frontend

```bash
cd frontend
npm install
npm start            # Vite dev server on http://127.0.0.1:3000/multiomics/
```

In development the frontend talks to `http://127.0.0.1:8000` (set in `frontend/.env.development`).
Open <http://127.0.0.1:3000/multiomics/> and click **Demo**.

### Docker

```bash
export DJANGO_SECRET_KEY="$(python -c 'import secrets; print(secrets.token_urlsafe(50))')"
cd frontend && npm install && npm run build && cd ..   # the frontend image serves frontend/build
docker compose up --build
```

## Configuration

Backend environment variables:

| Variable | Default | Purpose |
| --- | --- | --- |
| `DJANGO_SECRET_KEY` | none (**required** unless debugging) | Django secret key. Never commit it. |
| `DJANGO_DEBUG` | `0` | `1` enables debug mode and a throw-away secret key for local development. |
| `DJANGO_ALLOWED_HOSTS` | `localhost,127.0.0.1` | Comma-separated host names the API will answer to. |
| `DJANGO_CORS_ORIGINS` | none (`localhost:3000` in debug) | Extra browser origins allowed to call the API. |

Frontend build variable: `VITE_API_HOST` — base URL of the API (defaults to the production deployment).
Example: `VITE_API_HOST=https://api.example.org npm run build`.

## API

All endpoints are `POST` (except `hello`) under `/multiomics_upload/`. Errors are returned as `400` with a generic
`details` message; internals are only written to the server log.

| Endpoint | Fields | Returns |
| --- | --- | --- |
| `reduceDimensionAndCluster/` | `dataset` (CSV file), `clusterSize` (1–1000), `clustering` (`auto`/`manual`), `fileType`, `fileName` | PCA scores, loadings, variance ratio, cluster labels/centroids, target–feature connections |
| `cluster/` | JSON `component1`, `component2` (equal-length lists), `clusterSize` | K-Means labels and centroids for the chosen components |
| `keggPathway/` | `data` (CSV of EC numbers) | EC → compound links with details |
| `hello/` (GET) | – | Health check |

## Testing

```bash
# backend: API end-to-end tests against the sample datasets (from backend/)
DJANGO_DEBUG=1 python manage.py test

# browser end-to-end tests (from e2e/) - see e2e/README.md
npm install && npx playwright install chromium
PYTHON=/path/to/python npx playwright test                       # against the production build
E2E_FRONTEND=dev PYTHON=/path/to/python npx playwright test      # against the Vite dev server
```

The Playwright suite checks that the page is not blank, that **Demo** and a real CSV upload go through the backend and
render plots, that the 3D view draws, and that the API rejects bad input cleanly.

## Security notes

* Secrets come from the environment; DEBUG is off by default; CORS and allowed hosts are explicit.
* Uploads are size-limited (50 MB) and validated; server errors are logged, not returned to clients.
* Dependencies are kept on supported releases (Django 4.2 LTS, Vite). Run `npm audit` / `pip-audit` regularly.
* If you ever used the old repository version, rotate the previous Django `SECRET_KEY` — it exists in git history.

## Known issues

* Mouse-clicking the 2D/3D radio buttons in the sidebar does not switch views (they are wrapped in a router link);
  use the keyboard arrows. Tracked as a skipped Playwright test.
* `npm audit` still reports `d3-color` (via d3 v5); fixing it requires porting the d3 event handlers to d3 v7.
