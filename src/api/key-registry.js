// Issued API keys. Only a SHA-256 hash of each key is stored here (the repository is
// public; a hash cannot be turned back into the key). Add keys with
//   node scripts/issue-api-key.mjs --plan business --label sandbox-12 --days 90
// which prints the key once and appends its entry below. Revoke a key by setting
// `revoked: true` (or deleting its line) and deploying. Labels are neutral ids, never
// company or person names. A JSON array of the same shape in the DIPLOMATICA_API_KEYS
// environment variable (Cloudflare Pages secret) is merged in, for keys that should not
// wait for a deploy.
//
// Fields: id, hash (sha256 hex of the full key), plan (builder | business), sandbox
// (true = free test key, not metered or billed), issued, expires (YYYY-MM-DD, inclusive).
export const KEYS = [
  // KEYS:BEGIN
  { id: 'owner-01', hash: 'a38587e1d8b32f6b1688b43a6b0d1d0d9d6eb041a6e556e2f7d67dea9ae56094', plan: 'business', sandbox: true, issued: '2026-12-18', expires: '2028-01-02' },
  { id: 'sandbox-01', hash: 'b2e64e48feadfcae13afb5421ec73b09d9d1fbae8eee36ef10c10e37f427b3e8', plan: 'business', sandbox: true, issued: '2026-12-18', expires: '2027-03-18' },
  { id: 'sandbox-02', hash: 'f50a88501ff668e8bb8b605fcc9c2ef042df728f10496568874a74d1e5ca04fb', plan: 'business', sandbox: true, issued: '2026-12-18', expires: '2027-03-18' },
  { id: 'sandbox-03', hash: 'ab4072ed12afc8474c85c402f2b393420188808bdeca32dde30399423a65d777', plan: 'business', sandbox: true, issued: '2026-12-18', expires: '2027-03-18' },
  { id: 'sandbox-04', hash: 'aa057b0634662eeae5002a1dc8bb83d264aedec8bb26cd2efd49beeadbd80e51', plan: 'business', sandbox: true, issued: '2026-12-18', expires: '2027-03-18' },
  { id: 'sandbox-05', hash: '0836c553724ec99fefad3bdb4a2675da6063e1837b894e2d68e0ca7c341ada19', plan: 'business', sandbox: true, issued: '2026-12-18', expires: '2027-03-18' },
  { id: 'sandbox-06', hash: 'a063feea6263c66c3648a918561653db793476489d8ac67606985af1870e788f', plan: 'business', sandbox: true, issued: '2026-12-18', expires: '2027-03-18' },
  { id: 'sandbox-07', hash: 'aaecd04a2437bd8694f6c49c2095b7ee6515d55f8c244b90ef24afebc25463fe', plan: 'business', sandbox: true, issued: '2026-12-18', expires: '2027-03-18' },
  { id: 'sandbox-08', hash: '947bf97aa7d440506dc589f50263a27588c06b70320da867477e49a10386726d', plan: 'business', sandbox: true, issued: '2026-12-18', expires: '2027-03-18' },
  { id: 'sandbox-09', hash: 'ed3028831df60096954735f8b348f902669bbd01e3e055df087b1e94e6972eca', plan: 'business', sandbox: true, issued: '2026-12-18', expires: '2027-03-18' },
  { id: 'sandbox-10', hash: 'e253638d9d165eb966517ff1b7f8c064805e3e19e51a24bfd00e1823c9d3070d', plan: 'business', sandbox: true, issued: '2026-12-18', expires: '2027-03-18' },
  { id: 'sandbox-11', hash: 'bd5e25510326a8d6ef0091eece6b6dfe0244aa0b61e25d63b9de23f1667f6131', plan: 'business', sandbox: true, issued: '2026-12-18', expires: '2027-03-18' },
  // KEYS:END
];
