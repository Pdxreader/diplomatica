// Regional business-day calendars: states, provinces, cantons, counties and other
// subdivisions. Pure functions with no Node or Astro imports, so the same code runs at build
// time, in tests, in the /v1/workdays/ Pages Function and in the MCP server.
//
// datasets/public-holidays/subdivisions/{id}.json stores each region as differences from the
// national calendar (/v1/calendars/{id}.json):
//   add      days off (or make-up working days) that only apply there
//   remove   national rows that do not apply there (a federal holiday a state does not keep,
//            or a holiday the state observes under another name)
//   weekend  only when the region's weekend differs (Kedah, Kelantan, Terengganu: Friday-Saturday)
// mergeSubdivision() turns national + region back into a full calendar in the national shape,
// so makeCalendar() and the rest of workdays.js work on it unchanged.
import { workingDaysOf } from './workdays.js';

const ISO_DAYS = ['', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const SITE = 'https://diplomatica.io';
const key = (d) => `${d.date}|${d.kind}|${d.name ?? ''}`;
const norm = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '');

// The ISO 3166-2 style place code for a region: "US-CA". Codes that are not ISO (Augsburg,
// Belgium's language communities) get "{ISO2}-{code}" all the same, so every region has one.
export const placeCode = (iso2, r) => r.iso_3166_2 ?? `${iso2}-${r.code}`;

// Find a region by code ("CA"), place code ("US-CA"), or name in any listed form ("California",
// "Bayern"). Accents and case are ignored.
export function findSubdivision(file, q) {
  if (!file || q == null || q === '') return null;
  const n = norm(q);
  const iso2 = norm(file.iso2);
  return file.subdivisions.find((r) => norm(r.code) === n || norm(placeCode(file.iso2, r)) === n || `${iso2}${norm(r.code)}` === n)
    ?? file.subdivisions.find((r) => norm(r.name) === n || (r.other_names ?? []).some((x) => norm(x) === n))
    ?? null;
}

// True when the asked region is the one the national calendar already follows (England for
// the United Kingdom), so the national calendar is the answer.
export function isNationalRegion(file, q) {
  const nat = typeof file?.national === 'string' ? file.national : file?.national?.subdivision;
  if (!nat || q == null) return false;
  const n = norm(q);
  return n === norm(nat.split('-').slice(1).join('-')) || n === norm(nat);
}

// Splits "US-CA" into { country: "US", region: "CA" }. Only for a two-letter prefix, because
// Diplomatica ids have hyphens too ("united-states", "bosnia-and-herzegovina").
export function splitPlace(q) {
  const m = String(q ?? '').trim().match(/^([A-Za-z]{2})-([A-Za-z0-9]{1,12})$/);
  return m ? { country: m[1], region: m[2] } : null;
}

// Short list of a country's regions, for answers that say what can be asked for.
export const regionList = (file) => (file?.subdivisions ?? []).map((r) => ({ code: r.code, place: placeCode(file.iso2, r), name: r.name }));

// National calendar + one region -> a full calendar in the /v1/calendars/{id}.json shape.
export function mergeSubdivision(national, file, region) {
  const drop = new Set(region.remove.map(key));
  const tag = { status: file.status, source_id: file.source_id, license_id: file.license_id, regional: true };
  const days = national.days.filter((d) => !drop.has(key(d))).concat(region.add.map((d) => ({ ...d, ...tag })));
  days.sort((a, b) => a.date.localeCompare(b.date) || a.kind.localeCompare(b.kind));
  const weekend = region.weekend ?? national.weekend;
  const place = placeCode(file.iso2, region);
  const years = national.years.map((y) => {
    const inYear = days.filter((d) => d.date.startsWith(String(y.year)));
    const regional = region.add.some((d) => d.date.startsWith(String(y.year))) || region.remove.some((d) => d.date.startsWith(String(y.year)));
    return { ...y, working_days: workingDaysOf(y.year, weekend, inYear), makeup_workdays: inYear.filter((d) => d.kind === 'makeup_workday').length,
      ...(regional && y.status !== 'predicted' ? { regional_status: 'predicted' } : {}) };
  });
  const sources = { ...national.sources };
  if (!sources[file.source_id] && file.source) sources[file.source_id] = file.source;
  const name = `${region.name}, ${national.entity.name}`;
  const { subdivisions: _list, ...base } = national;
  return {
    ...base,
    entity: national.entity,
    subdivision: { code: region.code, place, name: region.name, ...(region.other_names ? { other_names: region.other_names } : {}), ...(region.iso_3166_2 ? { iso_3166_2: region.iso_3166_2 } : {}) },
    name,
    weekend, weekend_names: weekend.map((d) => ISO_DAYS[d]),
    years, days,
    superseded: national.superseded ?? [],
    sources,
    url: `${SITE}/v1/workdays/${place}/calendar`,
    national_calendar: national.url,
    regional_calendars: `${SITE}/v1/calendars/${national.entity.id}/subdivisions.json`,
    notes: [
      `Business-day calendar for ${name}: the national calendar plus days that only apply there, minus national days it does not keep.`,
      ...(national.notes ?? []).slice(0, 2),
      'Regional rows carry "regional": true. Regional holidays are predicted from python-holidays rules; local authorities can add one-off days.',
    ],
    cite: `${name} business-day calendar ${years[0].year}-${years.at(-1).year}. Diplomatica Factbook, ${SITE}/v1/workdays/${place}/calendar, from ${Object.values(sources).map((s) => s.name).filter(Boolean).join(' and ')}.`,
  };
}

// What changes in a region compared with the national calendar, for one year (pages and summaries).
export function regionDiff(region, year) {
  const y = String(year);
  return { add: region.add.filter((d) => d.date.startsWith(y)), remove: region.remove.filter((d) => d.date.startsWith(y)) };
}
