const GOOGLE = "https://accounts.google.com/gsi/";

export function contentPolicy(nonce: string, apiUrl: string, isDevelopment: boolean) {
  const rules = {
    "default-src": ["'self'"],
    "script-src": ["'self'", `'nonce-${nonce}'`, `${GOOGLE}client`, ...(isDevelopment ? ["'unsafe-eval'"] : [])],
    "style-src": ["'self'", "'unsafe-inline'", `${GOOGLE}style`],
    "img-src": ["'self'", "data:"],
    "font-src": ["'self'"],
    "connect-src": ["'self'", new URL(apiUrl).origin, GOOGLE, ...(isDevelopment ? ["ws:"] : [])],
    "manifest-src": ["'self'"],
    "worker-src": ["'self'"],
    "frame-src": [GOOGLE],
    "object-src": ["'none'"],
    "base-uri": ["'none'"],
    "form-action": ["'self'"],
    "frame-ancestors": ["'none'"],
  };
  return Object.entries(rules)
    .map(([rule, sources]) => `${rule} ${sources.join(" ")}`)
    .join("; ");
}
