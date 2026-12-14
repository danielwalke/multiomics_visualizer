// Backend base URL. Set REACT_APP_API_HOST at build/start time (see .env.development);
// falls back to the production deployment.
export const host = process.env.REACT_APP_API_HOST || "https://mdoa-tools.bi.denbi.de";

export const requestBodySize = 1000000;  //1MB
