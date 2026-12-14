const {test, expect} = require("@playwright/test");
const path = require("path");

const sample = name => path.join(__dirname, "..", "..", name);

// the d3 score plots: large svgs with one <circle> per sample (not the small MUI icon svgs)
const plotCircles = page => page.evaluate(() =>
  [...document.querySelectorAll("svg")].filter(s => s.clientWidth > 200).map(s => s.querySelectorAll("circle").length));

const collectErrors = page => {
  const errors = [];
  page.on("pageerror", e => errors.push(e.message));
  return errors;
};

test("home page renders with demo entry point", async ({page}) => {
  const errors = collectErrors(page);
  await page.goto("/multiomics/");
  // guards against a blank page: the app must mount into #root and show its header and content
  await expect(page.locator("#root > *").first()).toBeVisible();
  await expect(page.getByText("Multiomics Visualizer", {exact: true})).toBeVisible();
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
  // one score plot per demo omics layer, each with one point per sample (30)
  await expect.poll(async () => (await plotCircles(page)).filter(n => n >= 30).length, {timeout: 30_000}).toBeGreaterThanOrEqual(1);
  await expect(page.getByText(/Component 1 \(Variance/).first()).toBeVisible();
  await expect(page.getByText("Score Plot", {exact: true}).first()).toBeVisible();
  expect(errors).toEqual([]);
});

test("switching the demo to 3D (keyboard) renders a WebGL canvas", async ({page}) => {
  const errors = collectErrors(page);
  await page.goto("/multiomics/");
  await page.getByRole("button", {name: "Demo"}).click();
  await expect.poll(async () => (await plotCircles(page)).some(n => n >= 30), {timeout: 30_000}).toBe(true);
  await page.getByText("Visualization", {exact: true}).click();
  await page.getByRole("radio", {name: "2D"}).focus();
  await page.keyboard.press("ArrowDown");
  await expect(page.locator("canvas").first()).toBeVisible();
  await page.waitForTimeout(1500); // let a few WebGL frames render
  // a blank canvas screenshots as a tiny, highly compressible PNG; a rendered scene is much larger
  const png = await page.locator("canvas").first().screenshot();
  expect(png.length).toBeGreaterThan(12_000);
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
  await expect.poll(async () => (await plotCircles(page)).some(n => n >= 30), {timeout: 30_000}).toBe(true);
});

test("backend rejects an invalid request without leaking internals", async ({request}) => {
  const r = await request.post("http://127.0.0.1:8000/multiomics_upload/reduceDimensionAndCluster/", {
    multipart: {clusterSize: "abc"},
  });
  expect(r.status()).toBe(400);
  expect(await r.text()).not.toContain("Traceback");
});
