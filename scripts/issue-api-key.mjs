// Issue an API key by hand (Stripe checkout is off in V1).
//   node scripts/issue-api-key.mjs --plan business --label sandbox-12 --days 90 [--live]
// Prints the key ONCE and appends its SHA-256 hash to src/api/key-registry.js. Commit and
// deploy, then send the key to its holder privately. Labels are neutral ids (sandbox-12),
// never company or person names: the repository is public.
// --revoke <id> marks a key revoked instead.
import { readFileSync, writeFileSync } from 'node:fs';
import { randomBytes, createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const FILE = fileURLToPath(new URL('../src/api/key-registry.js', import.meta.url));
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(`--${k}`); return i >= 0 ? args[i + 1] : d; };
const src = readFileSync(FILE, 'utf8');

const revoke = opt('revoke');
if (revoke) {
  const re = new RegExp(`(\\{ id: '${revoke.replace(/[^\w-]/g, '')}',[^\\n]*?)( \\},)`);
  if (!re.test(src)) { console.error(`No key ${revoke}`); process.exit(1); }
  writeFileSync(FILE, src.replace(re, (_, a, b) => (a.includes('revoked') ? a + b : `${a}, revoked: true${b}`)));
  console.log(`Revoked ${revoke}. Commit and deploy.`);
  process.exit(0);
}

const plan = opt('plan', 'builder');
if (!['builder', 'business'].includes(plan)) { console.error('--plan builder|business'); process.exit(1); }
const label = opt('label');
if (!label || !/^[a-z0-9-]{3,40}$/.test(label)) { console.error('--label like sandbox-12 (lowercase letters, digits, dashes)'); process.exit(1); }
if (src.includes(`id: '${label}'`)) { console.error(`Label ${label} already used`); process.exit(1); }
const days = Number(opt('days', 90));
const live = args.includes('--live');

const ALPHA = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
let body = '';
while (body.length < 32) { const b = randomBytes(1)[0]; if (b < 248) body += ALPHA[b % 62]; }
const key = `dpk_${live ? 'live' : 'test'}_${body}`;
const hash = createHash('sha256').update(key).digest('hex');
const today = new Date().toISOString().slice(0, 10);
const expires = new Date(Date.now() + days * 86400000).toISOString().slice(0, 10);
const line = `  { id: '${label}', hash: '${hash}', plan: '${plan}', sandbox: ${!live}, issued: '${today}', expires: '${expires}' },\n`;
writeFileSync(FILE, src.replace('  // KEYS:END', `${line}  // KEYS:END`));
console.log(JSON.stringify({ id: label, plan, sandbox: !live, expires, key }));
