# Frontend

React 16 single-page app (MobX state, Material-UI, D3 for 2D plots, three.js for the 3D view), built with Vite.
See the [repository README](../README.md) for the overall architecture and setup.

| Command | Purpose |
| --- | --- |
| `npm install` | install dependencies |
| `npm start` | dev server on <http://127.0.0.1:3000/multiomics/> (API: `.env.development`) |
| `npm run build` | production build into `build/` (set `VITE_API_HOST` to the API URL) |
| `npm run preview` | serve the production build locally on port 3100 |

The app is served under the `/multiomics/` base path. Source layout: `src/Components` (UI, grouped by feature),
`src/Components/State Management` (MobX stores), `src/App Configurations` (API endpoints and settings).
Browser tests live in [`../e2e`](../e2e).
