// Backend base URL. Set VITE_API_HOST at build/start time (see .env.development);
// falls back to the production deployment.
export const host = import.meta.env.VITE_API_HOST || "https://mdoa-tools.bi.denbi.de";

export const requestBodySize = 1000000;  //1MB
