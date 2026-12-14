import {defineConfig} from "vite";
import react from "@vitejs/plugin-react";

// The app is served under /multiomics/ (see nginx.conf and the router basename).
export default defineConfig({
  base: "/multiomics/",
  resolve: {
    // material-table's @material-ui/pickers ESM build re-exports TypeScript types, which esbuild's
    // dev-server dependency pre-bundling rejects; its CommonJS build is fine.
    alias: [{find: /^@material-ui\/pickers$/, replacement: "@material-ui/pickers/dist/material-ui-pickers.js"}],
  },
  // MobX 5 decorate() needs class fields compiled as assignments (as Babel/CRA did),
  // not as esbuild's defineProperty semantics, so run Babel's loose class-properties first.
  plugins: [react({
    include: /\.(js|jsx)$/,
    babel: {plugins: [["@babel/plugin-transform-class-properties", {loose: true}]]},
  })],
  // the code base keeps JSX in .js files
  esbuild: {loader: "jsx", include: /src\/.*\.js$/, exclude: []},
  optimizeDeps: {esbuildOptions: {loader: {".js": "jsx"}}},
  assetsInclude: ["**/*.zip", "**/*.pdf"],
  server: {port: 3000},
  build: {outDir: "build", chunkSizeWarningLimit: 4000},
});
