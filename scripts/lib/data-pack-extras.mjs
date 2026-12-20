// Add-on tables of the Country Data Pack (first wave, approved 2026-12-20): sanctions and
// export-control screening, geocoded conflict events, US arms sales and security aid,
// strategic ports, and an AI grounding kit. The fetchers in scripts/pack-extras/ write the
// raw tables to exports/raw/ (git-ignored); this module turns them into pack tables. An
// add-on whose raw file is missing is skipped, so the core pack still builds anywhere.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const RAW = path.join(process.cwd(), 'exports/raw');
const raw = (source, file) => {
  const p = path.join(RAW, source, file);
  return fs.existsSync(p) ? JSON.parse(fs.readFileSync(p, 'utf8')) : null;
};

export const EXTRA_SOURCES = {
  'us-csl': { publisher: 'US International Trade Administration', dataset: 'Consolidated Screening List (OFAC, BIS, State Department lists)', url: 'https://www.trade.gov/consolidated-screening-list', license_id: 'public-domain-us-gov', cadence: 'updated daily by ITA' },
  'uk-sanctions-list': { publisher: 'UK Foreign, Commonwealth and Development Office', dataset: 'The UK Sanctions List', url: 'https://www.gov.uk/government/publications/the-uk-sanctions-list', license_id: 'ogl-uk-3.0', cadence: 'updated whenever designations change' },
  'ucdp-ged': { publisher: 'Uppsala Conflict Data Program', dataset: 'UCDP Georeferenced Event Dataset (GED)', url: 'https://ucdp.uu.se/downloads/', license_id: 'cc-by-4.0', cadence: 'yearly release' },
  'us-dsca-36b': { publisher: 'US Defense Security Cooperation Agency, via the Federal Register', dataset: 'Arms sales notifications (AECA section 36(b)(1))', url: 'https://www.federalregister.gov/agencies/defense-security-cooperation-agency', license_id: 'public-domain-us-gov', cadence: 'as notified to Congress' },
  'us-foreign-assistance': { publisher: 'US Department of State and USAID', dataset: 'ForeignAssistance.gov complete dataset', url: 'https://foreignassistance.gov/data', license_id: 'public-domain-us-gov', cadence: 'quarterly' },
  'nga-wpi': { publisher: 'US National Geospatial-Intelligence Agency', dataset: 'World Port Index (Pub. 150)', url: 'https://msi.nga.mil/Publications/WPI', license_id: 'public-domain-us-gov', cadence: 'updated several times a year' },
};

// Credit lines and notices that go into LICENSES.md for the add-ons.
export const EXTRA_NOTICES = [
  'Consolidated Screening List: this product uses the ITA Consolidated Screening List API but is not endorsed or certified by the International Trade Administration. The list is not a substitute for your own due diligence; only the official lists are authoritative.',
  'UCDP GED: cite Sundberg, Ralph and Erik Melander (2013) "Introducing the UCDP Georeferenced Event Dataset", Journal of Peace Research 50(4), and Davies, Shawn, Therese Pettersson and Magnus Öberg (2025) "Organized violence 1989-2024", Journal of Peace Research 62(4).',
  'Listed individuals are not included in the sanctions tables. Screen people against the official lists directly.',
  'Factbook history: the text is a work of the US government (public domain). It was parsed by the CIA World Factbooks Archive 1990-2025 project (github.com/MilkMp/CIA-World-Factbooks-Archive-1990-2025), released under CC0 1.0 and the MIT License: Copyright (c) 2026 MilkMp. Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files, to deal in them without restriction, provided this copyright and permission notice is included. THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND.',
  'Travel advisories: each row names its issuer and license. Advice changes often; check the issuer\'s page before relying on it. Contains public sector information licensed under the Open Government Licence v3.0 (UK) and the Open Government Licence - Canada; New Zealand advice is from SafeTravel (CC BY 4.0); French advice is from France Diplomatie (Licence Ouverte 2.0); Japanese advice is from the Ministry of Foreign Affairs of Japan; Taiwanese advice is from the Bureau of Consular Affairs (Open Government Data License 1.0).',
  'Alliance memberships: built from Wikidata (CC0) and published only for groups whose member count matches the group\'s official list.',
];

const ENTRY_COLS = ['entry_id', 'list', 'authority', 'type', 'name', 'alt_names', 'programs', 'countries', 'addresses', 'imo', 'vessel_flag', 'vessel_type', 'call_sign', 'gross_tonnage', 'listed_on', 'license_requirement', 'license_policy', 'federal_register_notice', 'source_url', 'source_id', 'license_id'];
const EVENT_COLS = ['event_id', 'entity_id', 'country', 'year', 'date_start', 'date_end', 'violence_type', 'conflict_name', 'dyad_name', 'side_a', 'side_b', 'adm_1', 'adm_2', 'place', 'latitude', 'longitude', 'location_precision', 'date_precision', 'deaths_best', 'deaths_low', 'deaths_high', 'deaths_civilians', 'source_id', 'license_id'];
const MONTH_COLS = ['entity_id', 'month', 'violence_type', 'events', 'deaths_best', 'deaths_civilians'];
const SALE_COLS = ['notice_id', 'published', 'entity_id', 'buyer', 'transmittal', 'value_total_usd', 'value_mde_usd', 'articles', 'url', 'source_id', 'license_id'];
const AID_COLS = ['entity_id', 'fiscal_year', 'transaction_type', 'total_usd', 'peace_security_usd', 'military_usd', 'source_id', 'license_id'];
export const CHUNK_COLS = ['chunk_id', 'entity_id', 'entity_name', 'category', 'title', 'text', 'audience', 'facts', 'source_ids', 'license_ids', 'attribution_required', 'citations', 'url', 'tokens_est'];

// Counts per place for the screening entries (an entry with addresses in two places counts in both).
export function sanctionsByCountry(entries) {
  const by = new Map();
  for (const e of entries) for (const id of String(e.countries ?? '').split(';').filter(Boolean)) {
    const k = `${id}|${e.authority}|${e.type}`;
    by.set(k, (by.get(k) ?? 0) + 1);
  }
  return [...by].map(([k, n]) => { const [entity_id, authority, type] = k.split('|'); return { entity_id, authority, type, entries: n }; })
    .sort((a, b) => a.entity_id.localeCompare(b.entity_id) || a.authority.localeCompare(b.authority) || a.type.localeCompare(b.type));
}

// AI grounding kit: one passage per place and topic, written from the latest values, each
// fact followed by its period and source, with a citation list a model can quote.
const fmt = (v) => (Math.abs(v) >= 1e12 ? `${+(v / 1e12).toFixed(2)} trillion` : Math.abs(v) >= 1e9 ? `${+(v / 1e9).toFixed(2)} billion` : Math.abs(v) >= 1e6 ? `${+(v / 1e6).toFixed(2)} million` : v.toLocaleString('en-US', { maximumFractionDigits: 2 }));
export function groundingChunks(latest, { sources, categories, site = 'https://diplomatica.io', noAttribution = new Set() }) {
  const cat = new Map(categories.map((c) => [c.id, c.title]));
  const groups = new Map();
  for (const r of latest) {
    const k = `${r.entity_id}|${r.category}`;
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(r);
  }
  const out = [];
  for (const [k, rows] of groups) {
    const [entity_id, category] = k.split('|');
    const name = rows[0].entity_name;
    rows.sort((a, b) => (a.value_num == null) - (b.value_num == null) || a.field_label.localeCompare(b.field_label));
    const lines = rows.map((r, i) => {
      const val = r.value_num != null ? `${fmt(r.value_num)}${r.unit ? ` ${r.unit}` : ''}` : String(r.value_text ?? '').slice(0, 600);
      const src = sources.get(r.source_id)?.short_name ?? sources.get(r.source_id)?.publisher ?? r.source_id;
      return `${r.field_label}: ${val}${r.period ? ` (${r.period})` : ''} [${i + 1}: ${src}]`;
    });
    const title = `${name}: ${cat.get(category) ?? category}`;
    const text = `${title}\n${lines.join('\n')}`;
    const citations = rows.map((r, i) => ({ n: i + 1, row_id: r.row_id, field_key: r.field_key, period: r.period, source_id: r.source_id, license_id: r.license_id, url: r.url }));
    out.push({
      chunk_id: crypto.createHash('sha1').update(k).digest('hex').slice(0, 16), entity_id, entity_name: name, category, title, text,
      audience: rows[0].audience, facts: rows.length, source_ids: [...new Set(rows.map((r) => r.source_id))].sort().join(';'),
      license_ids: [...new Set(rows.map((r) => r.license_id))].sort().join(';'), attribution_required: rows.some((r) => !noAttribution.has(r.license_id)),
      citations: JSON.stringify(citations), url: `${site}/country/${entity_id}/${rows[0].audience === 'security' ? 'security/' : ''}`, tokens_est: Math.ceil(text.length / 4),
    });
  }
  return out.sort((a, b) => a.entity_id.localeCompare(b.entity_id) || a.category.localeCompare(b.category));
}

// Every add-on table whose raw file exists, in the same shape as the core tables.
export function extraTables({ latest, sources, categories, site, noAttribution }) {
  const t = [];
  const sanc = raw('sanctions', 'entries.json');
  if (sanc) {
    t.push({ name: 'sanctions_entries', file: 'sanctions-entries', addon: 'security', columns: ENTRY_COLS, rows: sanc.rows, primaryKey: ['entry_id'], title: 'Sanctions and export-control entries', description: 'Companies, organizations, ships and aircraft on the US Consolidated Screening List (OFAC, BIS Entity List and other US lists) and the UK Sanctions List, with programs, countries, IMO numbers and listing dates. Individuals are left out.', retrieved: sanc.retrieved_at });
    t.push({ name: 'sanctions_by_country', file: 'sanctions-by-country', addon: 'security', columns: ['entity_id', 'authority', 'type', 'entries'], rows: sanctionsByCountry(sanc.rows), primaryKey: ['entity_id', 'authority', 'type'], foreignKeys: ['entity_id'], title: 'Sanctions entries by country', description: 'Number of listed companies, organizations, ships and aircraft with an address in each place, by list and type.' });
  }
  const ev = raw('conflict-events', 'events.json');
  if (ev) {
    t.push({ name: 'conflict_events', file: 'conflict-events', addon: 'security', columns: EVENT_COLS, rows: ev.rows, primaryKey: ['event_id'], title: 'Conflict events', description: `Every event of organized violence in UCDP GED ${ev.version} (1989 to 2025): date, place with coordinates, sides, type of violence and deaths (best, low, high, civilians).`, retrieved: ev.retrieved_at });
    const cm = raw('conflict-events', 'country-month.json');
    if (cm) t.push({ name: 'conflict_country_month', file: 'conflict-country-month', addon: 'security', columns: MONTH_COLS, rows: cm.rows, primaryKey: ['entity_id', 'month', 'violence_type'], foreignKeys: ['entity_id'], title: 'Conflict events by country and month', description: 'Events, deaths and civilian deaths by place, month and type of violence, from UCDP GED.' });
  }
  const sales = raw('arms-sales', 'notices.json');
  if (sales) t.push({ name: 'arms_sales', file: 'us-arms-sales', addon: 'security', columns: SALE_COLS, rows: sales.rows, primaryKey: ['notice_id'], title: 'US major arms sales notifications', description: 'Each proposed Foreign Military Sale notified to Congress and published in the Federal Register: buyer, estimated value and the equipment named.', retrieved: sales.retrieved_at });
  const aid = raw('foreign-aid', 'aid-by-country.json');
  if (aid) t.push({ name: 'us_aid', file: 'us-security-aid', addon: 'security', columns: AID_COLS, rows: aid.rows.map((r) => ({ ...r, source_id: 'us-foreign-assistance', license_id: 'public-domain-us-gov' })), primaryKey: ['entity_id', 'fiscal_year', 'transaction_type'], foreignKeys: ['entity_id'], title: 'US foreign aid and security assistance', description: 'US foreign assistance by place and fiscal year (obligations and disbursements): total, peace and security, and military assistance (FMF, IMET, peacekeeping and Defense-managed programs).', retrieved: aid.retrieved_at });
  const ports = raw('ports', 'ports.json');
  if (ports?.rows?.length) {
    const cols = Object.keys(ports.rows[0]);
    t.push({ name: 'ports', file: 'ports', addon: 'security', columns: cols, rows: ports.rows, primaryKey: ['port_id'], title: 'Ports', description: 'Every port in the World Port Index: harbor size and type, channel and pier depths, maximum vessel size, cranes, repairs, dry docks, supplies and coordinates.', retrieved: ports.retrieved_at, looseTypes: true });
  }
  if (latest) t.push({ name: 'grounding_chunks', file: 'grounding-chunks', addon: 'ai', columns: CHUNK_COLS, rows: groundingChunks(latest, { sources, categories, site, noAttribution }), primaryKey: ['chunk_id'], foreignKeys: ['entity_id'], title: 'AI grounding passages', description: 'One passage per place and topic, written from the latest values, with numbered citations (row id, source, license, link) a model can quote. Ready to embed for retrieval.', jsonl: true });
  return t;
}
