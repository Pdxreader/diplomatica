#!/usr/bin/env node
// US foreign aid and security assistance by country and fiscal year, from
// ForeignAssistance.gov's complete dataset (US government work, public domain).
// Streams the ~3.7 GB CSV once and keeps only totals, so nothing large is stored:
//   exports/raw/foreign-aid/aid-by-country.json
// Columns per country, fiscal year and transaction type (obligations, disbursements):
//   total_usd        all US foreign assistance
//   peace_security_usd  US category "Peace and Security" (counter-terrorism, demining,
//                    nonproliferation, counter-narcotics, conflict mitigation, military aid)
//   military_usd     military assistance: Foreign Military Financing, IMET, Peacekeeping
//                    Operations and Defense-managed programs
// Amounts are current US dollars, as reported by the agencies.
//
//   node scripts/pack-extras/foreign-aid.mjs   (NODE_USE_ENV_PROXY=1 in the cloud container)
import { csvRows } from './csv-stream.mjs';
import { entityByIso3, writeRaw } from './common.mjs';

export const URL = 'https://s3.amazonaws.com/files.explorer.devtechlab.com/us_foreign_aid_complete.csv';
const MILITARY_ACCOUNT = /foreign military financing|international military education|peace ?keeping operations|military assistance/i;

// Works on an array or a stream of rows, so the big file is never held in memory.
export async function aggregate(rows) {
  const out = new Map();
  for await (const r of rows) {
    const id = entityByIso3.get((r['Country Code'] ?? '').trim());
    const fy = Number(r['Fiscal Year']);
    const tt = (r['Transaction Type Name'] ?? '').trim().toLowerCase();
    const amt = Number(r['Current Dollar Amount']);
    if (!id || !fy || !Number.isFinite(amt) || !/^(obligations|disbursements)$/.test(tt)) continue;
    const k = `${id}|${fy}|${tt}`;
    let a = out.get(k);
    if (!a) out.set(k, (a = { entity_id: id, fiscal_year: fy, transaction_type: tt, total_usd: 0, peace_security_usd: 0, military_usd: 0 }));
    a.total_usd += amt;
    if (r['US Category Name'] === 'Peace and Security') a.peace_security_usd += amt;
    if (MILITARY_ACCOUNT.test(r['Funding Account Name'] ?? '') || /^(DOD|DSCA)$/i.test(r['Managing Agency Acronym'] ?? '')) a.military_usd += amt;
  }
  return [...out.values()].map((a) => ({ ...a, total_usd: Math.round(a.total_usd), peace_security_usd: Math.round(a.peace_security_usd), military_usd: Math.round(a.military_usd) }))
    .sort((a, b) => a.entity_id.localeCompare(b.entity_id) || a.fiscal_year - b.fiscal_year || a.transaction_type.localeCompare(b.transaction_type));
}

async function* fromUrl(url) {
  const res = await fetch(url, { headers: { 'user-agent': 'DiplomaticaFactbook-pack/1.0 (+https://diplomatica.io/bulk-data-license/)' } });
  if (!res.ok) throw new Error(`${res.status} for ${url}`);
  yield* csvRows(res.body);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  let n = 0;
  async function* counted(it) { for await (const r of it) { if (++n % 1e6 === 0) console.error(`${n / 1e6}M rows`); yield r; } }
  const agg = await aggregate(counted(fromUrl(process.argv[2] ?? URL)));
  writeRaw('foreign-aid', 'aid-by-country.json', { source: 'ForeignAssistance.gov complete dataset', url: 'https://foreignassistance.gov/data', license_id: 'public-domain-us-gov', rows_read: n, retrieved_at: new Date().toISOString().slice(0, 10), rows: agg });
  console.log(`foreign aid: ${n} rows read, ${agg.length} country-year-type totals`);
}
