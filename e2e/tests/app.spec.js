const {test, expect} = require("@playwright/test");
const path = require("path");

const sample = name => path.join(__dirname, "..", "..", name);

const collectErrors = page => {
  const errors = [];
  page.on("pageerror", e => errors.push(e.message));
  return errors;
};

test("home page renders with demo entry point", async ({page}) => {
  const errors = collectErrors(page);
  await page.goto("/multiomics/");
  await expect(page.getByRole("button", {name: "Demo"})).toBeVisible();
  await expect(page.getByText("Analysis Platform", {exact: true})).toBeVisible();
  expect(errors).toEqual([]);
});

test("demo dataset goes through the backend and renders a 2D plot", async ({page}) => {
  const errors = collectErrors(page);
  await page.goto("/multiomics/");
  const responses = [];
  page.on("response", r => r.url().includes("reduceDimensionAndCluster") && responses.push(r.status()));
  await page.getByRole("button", {name: "Demo"}).click();
  await expect(page).toHaveURL(/\/multiomics\/visualize/);
  await expect.poll(() => responses.length, {timeout: 60_000}).toBeGreaterThan(0);
  expect(responses.every(s => s === 200)).toBe(true);
  await expect(page.locator("svg circle, svg path").first()).toBeVisible();
  expect(errors).toEqual([]);
});

test("switching the demo to 3D (keyboard) renders a WebGL canvas", async ({page}) => {
  const errors = collectErrors(page);
  await page.goto("/multiomics/");
  await page.getByRole("button", {name: "Demo"}).click();
  await expect(page.locator("svg circle, svg path").first()).toBeVisible();
  await page.getByText("Visualization", {exact: true}).click();
  await page.getByRole("radio", {name: "2D"}).focus();
  await page.keyboard.press("ArrowDown");
  await expect(page.locator("canvas").first()).toBeVisible();
  await page.waitForTimeout(1500); // let a few WebGL frames render
  expect(errors).toEqual([]);
});

// Known pre-existing bug: the 2D/3D radios are wrapped in a react-router <Link>; a real mouse click
// is swallowed (the Link's preventDefault reverts the radio) so the selection never changes.
test.fixme("clicking the 3D radio switches to the 3D view", async ({page}) => {
  await page.goto("/multiomics/");
  await page.getByRole("button", {name: "Demo"}).click();
  await page.getByText("Visualization", {exact: true}).click();
  await page.getByText("3D", {exact: true}).last().click();
  await expect(page.locator("canvas").first()).toBeVisible();
});

test("uploading a sample CSV through the UI reaches the API and plots it", async ({page}) => {
  await page.goto("/multiomics/");
  await page.getByText("Data", {exact: true}).click();
  await page.getByText("Omics files").click();
  await page.locator('input[type="file"]').setInputFiles(sample("Genome.csv"));
  await expect(page.getByText("Genome.csv")).toBeVisible();
  // the sample files carry user-defined labels in row two, so switch from Auto to Manual clustering
  await page.getByText("Auto", {exact: true}).click();
  await page.getByRole("option", {name: "Manual"}).click();
  const [response] = await Promise.all([
    page.waitForResponse(r => r.url().includes("reduceDimensionAndCluster"), {timeout: 60_000}),
    (async () => {
      await page.getByRole("button", {name: "Close"}).click();
      await page.getByRole("button", {name: "Visualize"}).click();
    })(),
  ]);
  expect(response.status()).toBe(200);
  await expect(page.locator("svg circle, svg path").first()).toBeVisible();
});

test("backend rejects an invalid request without leaking internals", async ({request}) => {
  const r = await request.post("http://127.0.0.1:8000/multiomics_upload/reduceDimensionAndCluster/", {
    multipart: {clusterSize: "abc"},
  });
  expect(r.status()).toBe(400);
  expect(await r.text()).not.toContain("Traceback");
});
