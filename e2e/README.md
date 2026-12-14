# End-to-end tests (Playwright)

Drives the real built frontend against the real Django backend.

    # 1. build the frontend against the local API (from frontend/)
    REACT_APP_API_HOST=http://127.0.0.1:8000 npx react-scripts build
    #    (Node >= 20 with react-scripts 3: add NODE_OPTIONS="--openssl-legacy-provider --no-webstorage")
    # 2. install and run (from e2e/); PYTHON must point at an interpreter with backend/requirements.txt installed
    npm install && npx playwright install chromium
    PYTHON=/path/to/python npx playwright test
