// Cloudflare Pages: reads a JSON file from this deployment's static assets. env.ASSETS serves
// the file straight from the asset store, without passing through Pages Functions again,
// so the plan gate (src/api/gate.js) never sees these internal reads.
export const assetLoader = (request, env) => async (path) => {
  const res = await env.ASSETS.fetch(new URL(path, request.url));
  if (!res.ok) throw new Error(`${path}: ${res.status}`);
  return res.json();
};
