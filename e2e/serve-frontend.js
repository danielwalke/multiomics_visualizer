// Minimal static server for the production build, mounted at /multiomics with SPA fallback.
const http = require("http");
const fs = require("fs");
const path = require("path");

const root = path.resolve(process.env.BUILD_DIR || path.join(__dirname, "..", "frontend", "build"));
const port = Number(process.env.PORT || 3100);
const types = {".html": "text/html", ".js": "application/javascript", ".css": "text/css", ".json": "application/json",
  ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".ico": "image/x-icon", ".pdf": "application/pdf"};

http.createServer((req, res) => {
  const url = decodeURIComponent(req.url.split("?")[0]);
  const rel = url.replace(/^\/multiomics\/?/, "");
  let file = path.join(root, rel);
  if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) file = path.join(root, "index.html");
  res.writeHead(200, {"Content-Type": types[path.extname(file)] || "application/octet-stream"});
  fs.createReadStream(file).pipe(res);
}).listen(port, "127.0.0.1", () => console.log(`serving ${root} on ${port}`));
