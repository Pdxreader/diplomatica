#!/usr/bin/env node
// US major arms sales notifications for the Country Data Pack: each proposed Foreign
// Military Sale the Defense Security Cooperation Agency notified to Congress (Arms Export
// Control Act section 36(b)(1)), as published in the Federal Register. US government work,
// public domain. Parsed from each notice's text: transmittal number, buyer, estimated
// value, and the major defense equipment named. Writes exports/raw/arms-sales/notices.json.
//
//   node scripts/pack-extras/arms-sales.mjs   (needs www.federalregister.gov)
import fs from 'node:fs';
import path from 'node:path';
import { download, writeRaw, RAW } from './common.mjs';
import { placeOf } from './sanctions.mjs';

const API = 'https://www.federalregister.gov/api/v1/documents.json';
const query = (page) => `${API}?per_page=200&page=${page}&order=oldest&conditions[agencies][]=defense-department&conditions[type][]=NOTICE&conditions[term]=%22Arms%20Sales%20Notification%22&fields[]=document_number&fields[]=publication_date&fields[]=title&fields[]=html_url&fields[]=raw_text_url`;

// "$1.2 billion" / "$350 million" / "$12,500,000" -> dollars.
export function dollars(s) {
  const m = String(s ?? '').replace(/,/g, '').match(/\$\s*([\d.]+)\s*(billion|million|thousand)?/i);
  if (!m) return null;
  return Math.round(Number(m[1]) * ({ billion: 1e9, million: 1e6, thousand: 1e3 }[m[2]?.toLowerCase()] ?? 1));
}
// Buyer as named ("the Kingdom of Saudi Arabia", "NATO Support and Procurement Agency") -> place.
export function buyerPlace(b) {
  const x = String(b ?? '').replace(/^(the )?(government of (the )?)?/i, '').replace(/^(the )?(kingdom|republic|state|sultanate|emirate|commonwealth|federal republic|principality|grand duchy|hashemite kingdom) of (the )?/i, '').trim();
  return placeOf(x) ?? placeOf(b) ?? null;
}

// The notice text names the buyer as "(i) Prospective Purchaser: Government of X" and the
// value as "(iv) Estimated Value: ... Total $Y".
export function parseNotice(text) {
  const t = String(text ?? '').replace(/\s+/g, ' ');
  const buyer = t.match(/Prospective Purchaser:\s*(?:The\s+)?(?:Government of(?: the)?\s+)?(.+?)\s*\(ii\)/i)?.[1]?.replace(/[.;,]\s*$/, '').trim() ?? null;
  const tx = t.match(/Transmittal No\.?:?\s*([0-9]{2}-[0-9A-Z]+)/i)?.[1] ?? null;
  const valueSec = t.match(/Estimated Value:(.+?)(?:Funding Source|\(iii\))/i)?.[1] ?? '';
  const total = valueSec.match(/Total[^$]*(\$[\d.,]+\s*(?:billion|million)?)/i)?.[1] ?? null;
  const mde = valueSec.match(/Major Defense Equipment[^$]*(\$[\d.,]+\s*(?:billion|million)?)/i)?.[1] ?? null;
  const articles = t.match(/Description and Quantity or Quantities of Articles or Services under Consideration for Purchase:\s*(.+?)\s*\(iv\)/i)?.[1] ?? null;
  return { transmittal: tx, buyer, value_total_usd: dollars(total), value_mde_usd: dollars(mde), articles: articles ? articles.slice(0, 1500) : null };
}

// Notice texts are cached in exports/raw/arms-sales/texts/, so a run that the Federal
// Register throttles ("High endpoint volume") can pick up where it stopped.
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function noticeText(d, dir) {
  const file = path.join(dir, `${d.document_number}.txt`);
  if (fs.existsSync(file)) return fs.readFileSync(file, 'utf8');
  for (let i = 0; i < 6; i++) {
    const res = await fetch(d.raw_text_url, { headers: { 'user-agent': 'DiplomaticaFactbook-pack/1.0 (+https://diplomatica.io/bulk-data-license/)' } }).catch(() => null);
    const t = res?.ok ? await res.text() : '';
    if (t && !/High endpoint volume/i.test(t)) { fs.writeFileSync(file, t); await sleep(1500); return t; }
    await sleep(60000 * (i + 1));
  }
  return null;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const docs = [];
  for (let page = 1; page < 100; page++) {
    const res = JSON.parse((await download(query(page))).toString('utf8'));
    docs.push(...(res.results ?? []).filter((d) => /arms sales notification/i.test(d.title)));
    if (!res.next_page_url) break;
  }
  const dir = path.join(RAW, 'arms-sales', 'texts');
  fs.mkdirSync(dir, { recursive: true });
  const rows = [];
  let missing = 0;
  for (const d of docs) {
    const text = await noticeText(d, dir);
    if (!text) { missing++; continue; }
    const p = parseNotice(text);
    if (!p.buyer) continue;
    rows.push({ notice_id: `fr-${d.document_number}`, published: d.publication_date, entity_id: buyerPlace(p.buyer), ...p, url: d.html_url, source_id: 'us-dsca-36b', license_id: 'public-domain-us-gov' });
  }
  writeRaw('arms-sales', 'notices.json', { retrieved_at: new Date().toISOString().slice(0, 10), complete: missing === 0, rows });
  console.log(`arms sales: ${docs.length} notices found, ${rows.length} parsed, ${missing} texts not fetched, ${rows.filter((r) => !r.entity_id).length} buyers not matched`);
}
