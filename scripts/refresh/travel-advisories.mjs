#!/usr/bin/env node
// Refreshes datasets/us-state-travel (US State Department travel advisory levels,
// public domain) and datasets/uk-fcdo-travel (UK FCDO travel advice warnings,
// Open Government Licence v3.0). Both change several times a week, so the
// "Travel advisories" workflow runs this daily.
//
//   npm run refresh:travel
import { getJson, writeObservations, entities, TODAY, longDate } from './lib.mjs';

const byGec = new Map(entities.filter((e) => e.gec).map((e) => [e.gec, e.id]));
const ids = new Set(entities.map((e) => e.id));
const strip = (s) => String(s ?? '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
const LEVEL = { 1: 'Exercise normal precautions', 2: 'Exercise increased caution', 3: 'Reconsider travel', 4: 'Do not travel' };

// ---- US State Department: one advisory per country, keyed by GEC (FIPS) code. ----
async function us() {
  const res = await fetch('https://cadataapi.state.gov/api/TravelAdvisories', { headers: { accept: 'application/json', 'user-agent': 'DiplomaticaFactbook-refresh/1.0 (+https://diplomatica.io/sources/)' } });
  if (!res.ok) throw new Error(`State Department API ${res.status}`);
  const text = await res.text();
  const items = text.trim().startsWith('[') ? JSON.parse(text) : parseXml(text);
  const rows = new Map();
  for (const it of items) {
    const codes = [].concat(it.Category ?? []).flat();
    const m = String(it.Title ?? '').match(/Level (\d)\s*:\s*(.+)$/i);
    if (!m) continue;
    const level = +m[1];
    // The first paragraph names the reasons: "Reconsider travel to Guatemala due to crime and terrorism."
    const first = strip(String(it.Summary ?? '').split(/<\/p>/i)[0]);
    const why = first.match(/\bdue to (.+?)(?:\.|$)/i)?.[1];
    const date = String(it.Updated ?? it.Published ?? '').slice(0, 10);
    for (const c of codes) {
      const id = byGec.get(c);
      if (!id) continue;
      const base = { entity_id: id, period: date, as_of: date, source_id: 'us-state-travel', license_id: 'public-domain-us-gov', method: 'reported', retrieved_at: TODAY,
        release: `${String(it.Title).split(' - ')[0].replace(/\s*Travel Advisory\s*$/i, '')} travel advisory, issued or updated ${longDate(date)}`, url: it.Link };
      rows.set(id, [{ ...base, field_key: 'travel.us_advisory_level', value: { text: `Level ${level}: ${LEVEL[level]}${why ? ` (due to ${why.trim().replace(/\s+,/g, ',')})` : ''}` }, value_num: level, unit: 'level (1-4)',
        note: 'US State Department advice for US citizens: Level 1 exercise normal precautions, 2 exercise increased caution, 3 reconsider travel, 4 do not travel. Some areas may carry a higher level than the country as a whole.' }]);
    }
  }
  return rows;
}
// Minimal reader for the API's XML (ArrayOfRss), in case it ignores the Accept header.
function parseXml(xml) {
  const tag = (s, t) => s.match(new RegExp(`<${t}[^>]*>([\\s\\S]*?)</${t}>`))?.[1] ?? '';
  const unesc = (s) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
  return [...xml.matchAll(/<Rss>([\s\S]*?)<\/Rss>/g)].map(([, s]) => ({
    Category: [...tag(s, 'Category').matchAll(/<d\d+p1:string>([^<]+)</g)].map((x) => x[1]),
    Title: unesc(tag(s, 'Title')), Summary: unesc(tag(s, 'Summary')), Link: unesc(tag(s, 'Link')), Updated: tag(s, 'Updated'), Published: tag(s, 'Published'),
  }));
}

// ---- UK FCDO: travel advice per country from the GOV.UK Content API. ----
const FCDO_SLUG = {
  'st-helena-ascension-and-tristan-da-cunha': ['saint-helena-ascension-and-tristan-da-cunha'], 'federated-states-of-micronesia': ['micronesia'], naoero: ['nauru'],
  palestine: ['west-bank', 'gaza-strip'], usa: ['united-states'], 'cote-d-ivoire': ['cote-divoire'], congo: ['republic-of-the-congo'], 'pitcairn-island': ['pitcairn-islands'],
  myanmar: ['burma'], macao: ['macau'], 'st-kitts-and-nevis': ['saint-kitts-and-nevis'], 'st-lucia': ['saint-lucia'], 'st-martin-and-st-barthelemy': ['saint-martin', 'saint-barthelemy'],
  'st-pierre-and-miquelon': ['saint-pierre-and-miquelon'], 'st-vincent-and-the-grenadines': ['saint-vincent-and-the-grenadines'], 'cook-islands-tokelau-and-niue': ['cook-islands', 'tokelau', 'niue'],
  'cape-verde': ['cabo-verde'],
};
const ALERT = [
  ['avoid_all_travel_to_whole_country', 4, 'The FCDO advises against all travel to the whole country.'],
  ['avoid_all_travel_to_parts', 3, 'The FCDO advises against all travel to parts of the country.'],
  ['avoid_all_but_essential_travel_to_whole_country', 3, 'The FCDO advises against all but essential travel to the whole country.'],
  ['avoid_all_but_essential_travel_to_parts', 2, 'The FCDO advises against all but essential travel to parts of the country.'],
];
async function uk() {
  const index = await getJson('https://www.gov.uk/api/content/foreign-travel-advice');
  const rows = new Map();
  for (const child of index.links?.children ?? []) {
    const slug = child.details?.country?.slug;
    const targets = (FCDO_SLUG[slug] ?? [slug]).filter((id) => ids.has(id));
    if (!targets.length) continue;
    const page = await getJson(`https://www.gov.uk/api/content/foreign-travel-advice/${slug}`);
    const alerts = page.details?.alert_status ?? [];
    const hit = ALERT.filter(([k]) => alerts.includes(k));
    const text = hit.length === 2 && hit[0][0] === 'avoid_all_travel_to_parts' && hit[1][0] === 'avoid_all_but_essential_travel_to_parts'
      ? 'The FCDO advises against all travel to parts of the country, and against all but essential travel to other parts.'
      : hit.length ? hit.map((h) => h[2]).join(' ') : 'No FCDO advice against travel. Check the full advice for local laws, entry requirements and risks.';
    const date = String(page.public_updated_at ?? child.public_updated_at ?? TODAY).slice(0, 10);
    const change = strip(page.details?.change_description ?? '');
    for (const id of targets) {
      rows.set(id, [{
        entity_id: id, field_key: 'travel.uk_fcdo_advice', period: date, as_of: date, source_id: 'uk-fcdo-travel', license_id: 'ogl-uk-3.0', method: 'reported', retrieved_at: TODAY,
        value: { text }, value_num: Math.max(0, ...hit.map((h) => h[1])), unit: 'warning level (0-4)',
        note: change ? `Latest FCDO update (${longDate(date)}): ${change}` : null,
        release: `FCDO travel advice: ${page.title ?? child.title}, updated ${longDate(date)}`, url: `https://www.gov.uk/foreign-travel-advice/${slug}`,
      }]);
    }
    await new Promise((r) => setTimeout(r, 150)); // be polite to GOV.UK
  }
  return rows;
}

let failed = 0;
for (const [name, fn, source] of [['US State Department', us, 'us-state-travel'], ['UK FCDO', uk, 'uk-fcdo-travel']]) {
  try {
    const rows = await fn();
    if (rows.size < 150) throw new Error(`only ${rows.size} places; not overwriting`);
    // Each run keeps the latest advisory per place; history lives in git.
    const r = writeObservations(source, rows, { keyOf: (x) => x.field_key, preserve: ['retrieved_at'] });
    console.log(`${name}: ${r.entities} places, ${r.changed} changed`);
  } catch (err) {
    failed++;
    console.error(`${name}: ${err.message}`);
  }
}
process.exit(failed === 2 ? 1 : 0);
