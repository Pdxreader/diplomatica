// Netlify standby: reads a JSON file of the built site from disk (netlify.toml bundles
// dist/v1 into the functions with included_files), so internal reads skip the plan gate
// that netlify/functions/gate.mjs puts on the public URLs. Falls back to fetching the URL
// for files that are not gated.
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

export const assetLoader = (request) => async (path) => {
  if (!/^\/v1\/[\w./-]+$/.test(path) || path.includes('..')) throw new Error(`bad path ${path}`);
  for (const base of [process.cwd(), process.env.LAMBDA_TASK_ROOT].filter(Boolean)) {
    try { return JSON.parse(await readFile(join(base, 'dist', path), 'utf8')); } catch { /* try next */ }
  }
  const res = await fetch(new URL(path, request.url));
  if (!res.ok) throw new Error(`${path}: ${res.status}`);
  return res.json();
};
