#!/usr/bin/env node
// Internet speed by country and month for the Country Data Pack, from Measurement Lab's
// monthly country summaries of its NDT speed tests (CC0; measurementlab.net/data/stats).
// From January 2020, when the current test had replaced the older one.
// M-Lab turns latency and loss around so that a low percentile always means a slow
// connection (latency_p10 is the slow end); columns here say "slow" and "fast" instead.
// Tests are run by people who choose to, so this describes tests, not every user.
// Writes exports/raw/internet-speeds/speeds.json.
//
//   node scripts/pack-extras/internet-speeds.mjs   (NODE_USE_ENV_PROXY=1 in the cloud container)
import { parquetReadObjects } from 'hyparquet';
import { download, writeRaw, entityByIso2 } from './common.mjs';

export const BASE = 'https://storage.googleapis.com/mlab-sandbox-iqb-us-central1';
export const FIRST_MONTH = '2020-01';
export const MIN_TESTS = 100; // M-Lab: percentiles from fewer tests are unreliable
const round = (v, d) => (v == null || !Number.isFinite(Number(v)) ? null : +Number(v).toFixed(d));

export function speedRows(month, down, up) {
  const ups = new Map(up.map((r) => [r.country_code, r]));
  return down.filter((r) => entityByIso2.has(r.country_code)).map((d) => {
    const u = ups.get(d.country_code) ?? {};
    const tests = Number(d.sample_count);
    return {
      entity_id: entityByIso2.get(d.country_code), month, download_median_mbps: round(d.download_p50, 2), download_slow_mbps: round(d.download_p10, 2), download_fast_mbps: round(d.download_p90, 2),
      upload_median_mbps: round(u.upload_p50, 2), latency_median_ms: round(d.latency_p50, 1), latency_slow_ms: round(d.latency_p10, 1), loss_median_pct: round(d.loss_p50 == null ? null : d.loss_p50 * 100, 3),
      download_tests: tests, upload_tests: u.sample_count == null ? null : Number(u.sample_count), enough_tests: tests >= MIN_TESTS && Number(u.sample_count ?? 0) >= MIN_TESTS,
      source_id: 'mlab-ndt', license_id: 'cc0-1.0',
    };
  }).sort((a, b) => a.entity_id.localeCompare(b.entity_id));
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { files } = JSON.parse((await download(`${BASE}/manifest/v0/manifest.json`)).toString('utf8'));
  const months = Object.keys(files).map((f) => f.match(/^cache\/v1\/(\d{4})(\d{2})01T000000Z\/[^/]+\/downloads_by_country\/data\.parquet$/)).filter(Boolean)
    .map((m) => ({ month: `${m[1]}-${m[2]}`, down: m[0] })).filter((m) => m.month >= FIRST_MONTH).sort((a, b) => a.month.localeCompare(b.month));
  const read = async (f) => { const b = await download(files[f].url); return parquetReadObjects({ file: b.buffer.slice(b.byteOffset, b.byteOffset + b.length) }); };
  const rows = [];
  for (let i = 0; i < months.length; i += 8) {
    rows.push(...(await Promise.all(months.slice(i, i + 8).map(async (m) => speedRows(m.month, await read(m.down), await read(m.down.replace('downloads_by_country', 'uploads_by_country')))))).flat());
  }
  writeRaw('internet-speeds', 'speeds.json', { retrieved_at: new Date().toISOString().slice(0, 10), rows });
  console.log(`internet speeds: ${rows.length} rows, ${months.length} months (${months[0]?.month} to ${months.at(-1)?.month}), ${new Set(rows.map((r) => r.entity_id)).size} places`);
}
