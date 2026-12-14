const {defineConfig} = require("@playwright/test");
const path = require("path");

const python = process.env.PYTHON || "python";
const backend = path.join(__dirname, "..", "backend");

module.exports = defineConfig({
  testDir: "./tests",
  timeout: 90_000,
  expect: {timeout: 20_000},
  retries: 0,
  workers: 1,
  reporter: [["list"]],
  use: {baseURL: "http://127.0.0.1:3100", trace: "retain-on-failure", screenshot: "only-on-failure"},
  webServer: [
    {
      command: `"${python}" manage.py migrate --noinput && "${python}" manage.py runserver 8000 --noreload`,
      cwd: backend,
      url: "http://127.0.0.1:8000/multiomics_upload/hello/",
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
      env: {DJANGO_DEBUG: "1", DJANGO_CORS_ORIGINS: "http://127.0.0.1:3100"},
    },
    {
      command: "node serve-frontend.js",
      cwd: __dirname,
      url: "http://127.0.0.1:3100/multiomics/",
      reuseExistingServer: !process.env.CI,
    },
  ],
});
