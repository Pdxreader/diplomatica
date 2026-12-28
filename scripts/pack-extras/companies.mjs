#!/usr/bin/env node
// Companies and who owns them for the Country Data Pack, from the GLEIF Golden Copy (CC0):
// every active legal entity with a Legal Entity Identifier (LEI), and the parent, fund and
// branch relationships between them. Read from GLEIF's own public bucket on AWS Open Data.
// Left out: sole proprietors (they are people), closed, duplicate and annulled records, and
// street addresses (they can be home addresses).
// The file is large (about 540 MB zipped, 3 million records), so rows go to gzipped shards
// of JSON arrays: exports/raw/companies/{companies,ownership}-NNN.jsonl.gz + meta.json.
//
//   node scripts/pack-extras/companies.mjs   (NODE_USE_ENV_PROXY=1 in the cloud container)
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { download, writeRaw, entityByIso2, RAW } from './common.mjs';

export const BUCKET = 'https://gleif.s3.eu-central-1.amazonaws.com';
export const COMPANY_COLS = ['lei', 'name', 'name_latin', 'entity_id', 'legal_entity_id', 'jurisdiction', 'city', 'region_code', 'category', 'legal_form_code', 'registry_code', 'registry_number', 'founded', 'registration_status', 'updated_at', 'direct_parent_lei', 'ultimate_parent_lei', 'foreign_owned'];
export const OWNERSHIP_COLS = ['child_lei', 'parent_lei', 'relationship', 'child_entity_id', 'parent_entity_id', 'cross_border', 'start_date', 'registration_status'];
const RELATION = { IS_DIRECTLY_CONSOLIDATED_BY: 'direct_parent', IS_ULTIMATELY_CONSOLIDATED_BY: 'ultimate_parent', 'IS_FUND-MANAGED_BY': 'fund_manager', IS_SUBFUND_OF: 'umbrella_fund', IS_FEEDER_TO: 'master_fund', IS_INTERNATIONAL_BRANCH_OF: 'head_office' };
const SHARD = 250000;
const day = (s) => (s ? s.slice(0, 10) : null);

// GLEIF quotes every field, so a record ends at `"\n"` and fields are split by `","`. That is
// much faster than a character reader. A record whose field count is off (a quote or comma
// pattern inside a name) is read again character by character.
export function splitRecord(rec, width) {
  let f = rec.split('","');
  if (f.length !== width) {
    f = []; let cell = '', q = true;
    for (let i = 0; i < rec.length; i++) {
      const c = rec[i];
      if (q && c === '"' && rec[i + 1] === '"') { cell += '"'; i++; } else if (c === '"') q = !q; else if (c === ',' && !q) { f.push(cell); cell = ''; } else cell += c;
    }
    f.push(cell);
    return f;
  }
  return f.map((x) => (x.includes('""') ? x.replaceAll('""', '"') : x));
}
export async function* goldenRows(stream) {
  const dec = new TextDecoder();
  let buf = '', head = null;
  const emit = (rec) => { if (!head) { head = splitRecord(rec.replace(/^\uFEFF?"/, ''), rec.split('","').length); return null; } return splitRecord(rec, head.length); };
  for await (const chunk of stream) {
    const parts = (buf + dec.decode(chunk, { stream: true })).replaceAll('\r\n', '\n').split('"\n"');
    buf = parts.pop();
    for (const p of parts) { const f = emit(p); if (f?.length === head.length) yield [f, head]; }
  }
  const last = buf.replace(/"\s*$/, '');
  if (last) { const f = emit(last); if (f?.length === head.length) yield [f, head]; }
}

const at = (head) => { const m = new Map(head.map((h, i) => [h, i])); return (f, k) => f[m.get(k)] || null; };
export function companyRow(get, f) {
  const category = get(f, 'Entity.EntityCategory');
  const status = get(f, 'Registration.RegistrationStatus');
  if (get(f, 'Entity.EntityStatus') !== 'ACTIVE' || category === 'SOLE_PROPRIETOR' || !category || /DUPLICATE|ANNULLED/.test(status ?? '')) return null;
  const name = get(f, 'Entity.LegalName');
  let latin = null;
  if (/[^\u0000-\u024F\u1E00-\u1EFF\u2000-\u206F]/.test(name ?? '')) {
    const names = [];
    for (let i = 1; i <= 5; i++) names.push([get(f, `Entity.OtherEntityNames.OtherEntityName.${i}`), get(f, `Entity.OtherEntityNames.OtherEntityName.${i}.type`)], [get(f, `Entity.TransliteratedOtherEntityNames.TransliteratedOtherEntityName.${i}`), 'TRANSLITERATED']);
    latin = names.find(([n, t]) => n && t !== 'PREVIOUS_LEGAL_NAME' && /[A-Za-z]/.test(n) && !/[^\u0000-\u024F\u1E00-\u1EFF\u2000-\u206F]/.test(n))?.[0] ?? null;
  }
  return {
    lei: get(f, 'LEI'), name, name_latin: latin, entity_id: entityByIso2.get(get(f, 'Entity.HeadquartersAddress.Country')) ?? null, legal_entity_id: entityByIso2.get(get(f, 'Entity.LegalAddress.Country')) ?? null,
    jurisdiction: get(f, 'Entity.LegalJurisdiction'), city: get(f, 'Entity.HeadquartersAddress.City'), region_code: get(f, 'Entity.HeadquartersAddress.Region'), category: category.toLowerCase(),
    legal_form_code: get(f, 'Entity.LegalForm.EntityLegalFormCode'), registry_code: get(f, 'Entity.RegistrationAuthority.RegistrationAuthorityID'), registry_number: get(f, 'Entity.RegistrationAuthority.RegistrationAuthorityEntityID'),
    founded: day(get(f, 'Entity.EntityCreationDate')), registration_status: (status ?? '').toLowerCase() || null, updated_at: day(get(f, 'Registration.LastUpdateDate')), direct_parent_lei: null, ultimate_parent_lei: null, foreign_owned: null,
  };
}
// Relationships still in force whose two sides are both in the company table.
export function linkOwnership(companies, relations) {
  const by = new Map(companies.map((c) => [c.lei, c]));
  const out = [];
  for (const r of relations) {
    const child = by.get(r.child_lei), parent = by.get(r.parent_lei);
    if (!child || !parent || !r.relationship) continue;
    const cross = child.entity_id && parent.entity_id ? child.entity_id !== parent.entity_id : null;
    if (r.relationship === 'direct_parent') child.direct_parent_lei = r.parent_lei;
    if (r.relationship === 'ultimate_parent') child.ultimate_parent_lei = r.parent_lei;
    if (/^(direct|ultimate)_parent$/.test(r.relationship) && cross != null) child.foreign_owned = child.foreign_owned || cross;
    out.push({ ...r, child_entity_id: child.entity_id, parent_entity_id: parent.entity_id, cross_border: cross });
  }
  return out;
}
export function relationRow(get, f) {
  if (get(f, 'Relationship.RelationshipStatus') !== 'ACTIVE' || get(f, 'Relationship.StartNode.NodeIDType') !== 'LEI' || get(f, 'Relationship.EndNode.NodeIDType') !== 'LEI') return null;
  let start = null;
  for (let i = 1; i <= 5; i++) if (get(f, `Relationship.Period.${i}.periodType`) === 'RELATIONSHIP_PERIOD') start = day(get(f, `Relationship.Period.${i}.startDate`));
  return { child_lei: get(f, 'Relationship.StartNode.NodeID'), parent_lei: get(f, 'Relationship.EndNode.NodeID'), relationship: RELATION[get(f, 'Relationship.RelationshipType')] ?? null, start_date: start, registration_status: (get(f, 'Registration.RegistrationStatus') ?? '').toLowerCase() || null };
}

async function latestKey(kind) {
  for (let back = 0; back < 10; back++) {
    const d = new Date(Date.now() - back * 864e5).toISOString().slice(0, 10);
    const xml = (await download(`${BUCKET}/?list-type=2&prefix=data/csv/${kind}/date=${d}/`)).toString('utf8');
    const keys = [...xml.matchAll(/<Key>([^<]+\.csv\.gz)<\/Key>/g)].map((m) => m[1]).sort();
    if (keys.length) return keys.at(-1);
  }
  throw new Error(`no GLEIF ${kind} file in the last 10 days`);
}
async function readAll(key, fn) {
  const res = await fetch(`${BUCKET}/${key.split('/').map(encodeURIComponent).join('/')}`);
  if (!res.ok) throw new Error(`${res.status} for ${key}`);
  // Saved first: reading is slower than the download, and the server closes a stalled one.
  const file = path.join(RAW, 'companies', path.basename(key));
  fs.mkdirSync(path.dirname(file), { recursive: true });
  await pipeline(Readable.fromWeb(res.body), fs.createWriteStream(file));
  if (fs.statSync(file).size !== Number(res.headers.get('content-length'))) throw new Error(`short download of ${key}`);
  const rows = []; let get = null, n = 0;
  for await (const [f, head] of goldenRows(fs.createReadStream(file).pipe(zlib.createGunzip()))) { get ??= at(head); n++; const r = fn(get, f); if (r) rows.push(JSON.parse(JSON.stringify(r))); } // the copy frees the big text chunk the cells were cut from
  fs.unlinkSync(file);
  return { rows, n };
}
function shards(kind, cols, rows) {
  const dir = path.join(RAW, 'companies');
  fs.mkdirSync(dir, { recursive: true });
  for (const f of fs.readdirSync(dir)) if (f.startsWith(`${kind}-`)) fs.unlinkSync(path.join(dir, f));
  for (let i = 0; i * SHARD < rows.length; i++) {
    const text = rows.slice(i * SHARD, (i + 1) * SHARD).map((r) => JSON.stringify(cols.map((c) => r[c] ?? null))).join('\n');
    fs.writeFileSync(path.join(dir, `${kind}-${String(i).padStart(3, '0')}.jsonl.gz`), zlib.gzipSync(text, { level: 1 }));
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const [leiKey, rrKey] = [await latestKey('lei'), await latestKey('rr')];
  const [lei, rr] = await Promise.all([readAll(leiKey, companyRow), readAll(rrKey, relationRow)]);
  const companies = lei.rows.sort((a, b) => (a.lei < b.lei ? -1 : 1));
  const ownership = linkOwnership(companies, rr.rows).sort((a, b) => (a.child_lei + a.relationship + a.parent_lei < b.child_lei + b.relationship + b.parent_lei ? -1 : 1));
  shards('companies', COMPANY_COLS, companies);
  shards('ownership', OWNERSHIP_COLS, ownership);
  const meta = { file: leiKey, as_of: leiKey.match(/date=([\d-]+)/)[1], retrieved_at: new Date().toISOString().slice(0, 10), records_read: lei.n, rows: companies.length, relationships: ownership.length, places: new Set(companies.map((c) => c.entity_id).filter(Boolean)).size, no_place: companies.filter((c) => !c.entity_id).length };
  writeRaw('companies', 'meta.json', meta);
  console.log('companies:', JSON.stringify(meta));
}
