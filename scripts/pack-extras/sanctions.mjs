#!/usr/bin/env node
// Sanctions and export-control screening tables for the Country Data Pack:
//   - US Consolidated Screening List (International Trade Administration): OFAC SDN and
//     other OFAC lists, BIS Entity List, Unverified List and Military End User List, State
//     Department nonproliferation and ITAR debarred lists. US government work, public
//     domain. ITA's API terms ask services to say they are not endorsed by ITA (LICENSES.md).
//   - UK Sanctions List (FCDO), Open Government Licence v3.0.
// Companies, organizations, ships and aircraft only. Listed individuals are left out:
// the OGL does not cover personal data, and the US lists' people need a privacy review
// before they go in a product we sell (docs/bulk-data-license.md).
// Writes exports/raw/sanctions/entries.json.
//
//   node scripts/pack-extras/sanctions.mjs   (NODE_USE_ENV_PROXY=1 in the cloud container)
import { download, writeRaw, entityByIso2 } from './common.mjs';
import { parseCsv } from '../refresh/ourairports.mjs';
import { countryId } from '../refresh/sanctions-lists.mjs';

export const CSL_URL = 'https://data.trade.gov/downloadable_consolidated_screening_list/v1/consolidated.csv';
export const UK_URL = 'https://sanctionslist.fcdo.gov.uk/docs/UK-Sanctions-List.csv';

const clean = (s) => String(s ?? '').replace(/\s+/g, ' ').trim() || null;
// A country written as an ISO alpha-2 code or a name -> entity id (null when unknown).
export function placeOf(c) {
  const v = clean(c);
  if (!v) return null;
  if (/^[A-Z]{2}$/.test(v)) return entityByIso2.get(v) ?? null;
  return countryId(v) ?? null;
}
const imoOf = (s) => String(s ?? '').match(/\bIMO\s*(?:number|no\.?)?\s*[:#]?\s*(\d{7})\b/i)?.[1] ?? null;
const TYPE = { entity: 'organization', organization: 'organization', company: 'organization', vessel: 'vessel', ship: 'vessel', aircraft: 'aircraft', individual: 'individual', person: 'individual' };
export const typeOf = (s) => TYPE[String(s ?? '').trim().toLowerCase()] ?? 'organization';

// Several US lists (Entity List, Unverified List, MEU, nonproliferation) leave "type" blank
// and mix companies with people. A blank-type row is kept only when its name carries a clear
// organization word; the rest are dropped with the people. The Denied Persons and ITAR
// debarred lists are mostly people, so they are left out whole.
const ORG = /\b(ltd|limited|llc|l\.l\.c|inc|incorporated|corp|corporation|co\.?|company|companies|gmbh|ag|s\.?a\.?|s\.?r\.?l|b\.?v|plc|jsc|ojsc|pjsc|ooo|zao|oao|fze|fzc|fzco|llp|pte|pvt|sdn bhd|bhd|kft|sp\.? z o\.?o|group|holdings?|industr(y|ies|ial)|enterprises?|trading|technolog(y|ies)|tech|electronics?|systems?|institute|university|academy|laborator(y|ies)|labs?|center|centre|bureau|ministry|department|agency|organi[sz]ation|factory|plant|works|shipping|logistics|airlines?|aviation|bank|foundation|research|engineering|import|export|international|solutions|services|development|manufacturing|machinery|semiconductor|precision|optics|aerospace|defen[cs]e|military|navy|army|air force|force|guard|committee|council|office|station|port|association|cooperative|partnership)\b/i;
const PEOPLE_LISTS = /^(Denied Persons List|ITAR Debarred|Palestinian Legislative Council)/i;
export const isOrgName = (name) => ORG.test(String(name ?? ''));

// US Consolidated Screening List rows -> entries (no individuals).
export function fromCsl(rows) {
  const out = [];
  for (const r of rows) {
    if (PEOPLE_LISTS.test(r.source ?? '')) continue;
    if (!clean(r.type) && !isOrgName(r.name)) continue;
    const type = typeOf(r.type);
    if (type === 'individual') continue;
    // "addresses": "street, city, state, postal, CC; ..." — the country is the last part of each.
    const countries = [...new Set(String(r.addresses ?? '').split(';').map((a) => placeOf(a.split(',').pop())).filter(Boolean))];
    out.push({
      entry_id: `us-${slug(r.source)}-${r.entity_number || r._id}`, list: clean(r.source), authority: 'United States', type,
      name: clean(r.name), alt_names: clean(r.alt_names), programs: clean(r.programs), countries: countries.join(';') || null,
      addresses: clean(r.addresses), imo: imoOf(r.ids) ?? imoOf(r.remarks), vessel_flag: clean(r.vessel_flag), vessel_type: clean(r.vessel_type),
      call_sign: clean(r.call_sign), gross_tonnage: clean(r.gross_tonnage), listed_on: clean(r.start_date), license_requirement: clean(r.license_requirement),
      license_policy: clean(r.license_policy), federal_register_notice: clean(r.federal_register_notice), source_url: clean(r.source_list_url),
      source_id: 'us-csl', license_id: 'public-domain-us-gov',
    });
  }
  return out;
}

// UK Sanctions List CSV: one row per name or alias of a designation; group by Unique ID.
export function fromUk(raw) {
  const lines = raw.replace(/^\uFEFF/, '').split(/\r?\n/);
  const start = lines.findIndex((l) => /unique id/i.test(l));
  if (start < 0) throw new Error('UK Sanctions List: no header row with "Unique ID"');
  const rows = parseCsv(lines.slice(start).join('\n'));
  const head = Object.keys(rows[0] ?? {});
  const col = (re) => head.find((h) => re.test(h.trim()));
  const cols = (re) => head.filter((h) => re.test(h.trim()));
  const c = {
    id: col(/^unique id$/i), type: col(/^(designation type|individual, entity, ship|group type)$/i) ?? col(/designation type|entity type|group type/i),
    regime: col(/regime/i), name6: col(/^name 6$/i), names: cols(/^name [1-5]$/i), nameType: col(/^name type$/i), country: cols(/address country/i),
    imo: col(/imo/i), flag: col(/current.*flag/i), shipType: col(/type of ship/i), tonnage: col(/tonnage/i), designated: col(/date designated/i),
  };
  if (!c.id || !c.type) throw new Error(`UK Sanctions List: columns not found (${head.join(' | ')})`);
  const by = new Map();
  for (const r of rows) {
    const id = clean(r[c.id]);
    if (!id) continue;
    const type = typeOf(r[c.type]);
    if (type === 'individual') continue;
    const name = clean([...c.names.map((k) => r[k]), c.name6 && r[c.name6]].filter(Boolean).join(' '));
    let e = by.get(id);
    if (!e) by.set(id, (e = { entry_id: `uk-${id}`, list: 'UK Sanctions List', authority: 'United Kingdom', type, name: null, alts: new Set(), programs: new Set(), countries: new Set(),
      imo: null, vessel_flag: null, vessel_type: null, gross_tonnage: null, listed_on: null }));
    const primary = !c.nameType || /primary/i.test(r[c.nameType] ?? '');
    if (name) { if (primary && !e.name) e.name = name; else e.alts.add(name); }
    if (c.regime && clean(r[c.regime])) e.programs.add(clean(r[c.regime]));
    for (const k of c.country) { const p = placeOf(r[k]); if (p) e.countries.add(p); }
    e.imo ??= c.imo ? (String(r[c.imo] ?? '').match(/\d{7}/)?.[0] ?? null) : null;
    e.vessel_flag ??= c.flag ? clean(r[c.flag]) : null;
    e.vessel_type ??= c.shipType ? clean(r[c.shipType]) : null;
    e.gross_tonnage ??= c.tonnage ? clean(r[c.tonnage]) : null;
    e.listed_on ??= c.designated ? clean(r[c.designated]) : null;
  }
  return [...by.values()].map((e) => ({
    entry_id: e.entry_id, list: e.list, authority: e.authority, type: e.type, name: e.name ?? [...e.alts][0] ?? null,
    alt_names: [...e.alts].filter((a) => a !== e.name).join('; ') || null, programs: [...e.programs].join('; ') || null,
    countries: [...e.countries].join(';') || null, addresses: null, imo: e.imo, vessel_flag: e.vessel_flag, vessel_type: e.vessel_type, call_sign: null,
    gross_tonnage: e.gross_tonnage, listed_on: e.listed_on, license_requirement: null, license_policy: null, federal_register_notice: null,
    source_url: 'https://www.gov.uk/government/publications/the-uk-sanctions-list', source_id: 'uk-sanctions-list', license_id: 'ogl-uk-3.0',
  }));
}
const slug = (s) => String(s ?? 'list').toLowerCase().replace(/\(.*?\)/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

if (import.meta.url === `file://${process.argv[1]}`) {
  const [csl, uk] = await Promise.all([download(CSL_URL), download(UK_URL)]);
  const entries = [...fromCsl(parseCsv(csl.toString('utf8'))), ...fromUk(uk.toString('utf8'))];
  writeRaw('sanctions', 'entries.json', { retrieved_at: new Date().toISOString().slice(0, 10), rows: entries });
  const count = (f) => Object.entries(entries.reduce((m, e) => ({ ...m, [f(e)]: (m[f(e)] ?? 0) + 1 }), {}));
  console.log(`sanctions: ${entries.length} entries`, count((e) => `${e.authority}/${e.type}`));
}
