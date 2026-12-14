# End-to-end tests (Playwright)

Drives the real built frontend against the real Django backend.

    # 1. build the frontend against the local API (from frontend/)
    VITE_API_HOST=http://127.0.0.1:8000 npx vite build
    # 2. install and run (from e2e/); PYTHON must point at an interpreter with backend/requirements.txt installed
    npm install && npx playwright install chromium
    PYTHON=/path/to/python npx playwright test

Run against the Vite dev server instead of the production build (skips step 1; also catches dev-only breakage):

    E2E_FRONTEND=dev PYTHON=/path/to/python npx playwright test
