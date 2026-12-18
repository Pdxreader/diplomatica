// Travel advisory issuers and the one 1-4 scale used to compare them.
// Pure module (no Node imports): used by scripts/build-advisories.mjs, the build, and tests.
//
//   1 normal precautions · 2 increased caution · 3 avoid non-essential travel · 4 do not travel
// Each issuer's own levels map onto it as below. Where a feed says only that some part of
// the country has a level (UK, Japan, Netherlands, France, Taiwan), the level is the highest for any part,
// and `regional` is true when other parts are lower.

export const LEVEL_TEXT = { 1: 'Normal precautions', 2: 'Increased caution', 3: 'Avoid non-essential travel', 4: 'Do not travel' };

export const ISSUERS = [
  { id: 'us', source: 'us-state-travel', field: 'travel.us_advisory_level', country: 'United States', name: 'US State Department', scale: 'Levels 1-4',
    norm: (n) => n, regional: () => false },
  { id: 'uk', source: 'uk-fcdo-travel', field: 'travel.uk_fcdo_advice', country: 'United Kingdom', name: 'UK FCDO', scale: 'Advice against all or all but essential travel, to all or part of the country',
    norm: (n) => (n >= 2 ? n : 1), regional: (row) => /\bparts\b/i.test(row.value?.text ?? '') },
  { id: 'ca', source: 'ca-travel-advice', field: 'travel.ca_advisory_level', country: 'Canada', name: 'Global Affairs Canada', scale: 'Risk levels 0-3',
    norm: (n) => n + 1, regional: (row) => !!row.regional },
  { id: 'jp', source: 'jp-mofa-anzen', field: 'travel.jp_danger_level', country: 'Japan', name: 'Japan MOFA', scale: 'Danger levels 1-4 (0 none)',
    norm: (n) => Math.min(4, n + 1), regional: (row) => !!row.regional },
  { id: 'nl', source: 'nl-reisadvies', field: 'travel.nl_travel_colour', country: 'Netherlands', name: 'Netherlands MFA', scale: 'Colour codes green, yellow, orange, red',
    norm: (n) => n, regional: (row) => !!row.regional },
  { id: 'nz', source: 'nz-safetravel', field: 'travel.nz_advice_level', country: 'New Zealand', name: 'New Zealand MFAT (SafeTravel)', scale: 'Advice levels 1-4 (0 no advice level)',
    norm: (n) => Math.max(1, n), regional: () => false },
  { id: 'fr', source: 'fr-conseils-voyageurs', field: 'travel.fr_vigilance_colour', country: 'France', name: 'France MEAE (Conseils aux voyageurs)', scale: 'Vigilance colours green, yellow, orange, red',
    norm: (n) => n, regional: (row) => !!row.regional },
  { id: 'tw', source: 'tw-boca-travel', field: 'travel.tw_warning_level', country: 'Taiwan', name: 'Taiwan BOCA', scale: 'Warning levels 1-4: grey, yellow, orange, red (0 none)',
    norm: (n) => Math.max(1, n), regional: (row) => !!row.regional },
];
export const ISSUER = Object.fromEntries(ISSUERS.map((i) => [i.id, i]));

// One observation row -> one advisory_snapshot row.
export function snapshotOf(iss, row, retrievedAt) {
  const n = Number(row.value_num);
  return {
    issuer: iss.id, level_native: n, level_text: row.value?.text ?? null, level_norm: iss.norm(n), regional: iss.regional(row),
    issued_at: String(row.period ?? row.as_of ?? '').slice(0, 10), retrieved_at: retrievedAt, url: row.url ?? null,
    source_id: row.source_id, license_id: row.license_id,
  };
}

// Median (halves rounded up, the cautious side), highest, and who said what. Needs two issuers.
// A level that covers only part of a country (regional) counts one step lower in the median,
// so border-zone warnings from several governments do not make the whole country "do not
// travel"; the highest level still shows the strictest advice for any part.
export const medianLevel = (x) => (x.regional ? Math.max(1, x.level_norm - 1) : x.level_norm);
export function consensusOf(snaps) {
  const s = snaps.filter((x) => x.level_norm >= 1 && x.level_norm <= 4);
  if (s.length < 2) return null;
  const lv = s.map(medianLevel).sort((a, b) => a - b);
  const mid = lv.length / 2;
  const median = lv.length % 2 ? lv[Math.floor(mid)] : Math.ceil((lv[mid - 1] + lv[mid]) / 2);
  const highest = Math.max(...s.map((x) => x.level_norm));
  const top = s.filter((x) => x.level_norm === highest).map((x) => ISSUER[x.issuer].country);
  const issuers = s.map((x) => ISSUER[x.issuer].country);
  const agree = new Set(s.map((x) => x.level_norm)).size === 1 && !s.some((x) => x.regional);
  const text = agree
    ? `Level ${median} (${LEVEL_TEXT[median].toLowerCase()}): all ${s.length} governments agree`
    : `Level ${median} (${LEVEL_TEXT[median].toLowerCase()}) across ${s.length} governments; highest level ${highest} (${LEVEL_TEXT[highest].toLowerCase()}) from ${top.join(', ')}`;
  return { median, highest, count: s.length, agree, issuers, text, latest: s.map((x) => x.issued_at).sort().at(-1) };
}

// Consecutive snapshots of one issuer where the level or the regional flag changed.
export function changesOf(entityId, snapshots) {
  const last = new Map(), out = [];
  for (const s of snapshots) {
    const prev = last.get(s.issuer);
    if (prev && (prev.level_norm !== s.level_norm || prev.regional !== s.regional)) {
      out.push({ entity_id: entityId, issuer: s.issuer, date: s.retrieved_at, issued_at: s.issued_at, before: { level_norm: prev.level_norm, level_native: prev.level_native, level_text: prev.level_text, regional: prev.regional },
        after: { level_norm: s.level_norm, level_native: s.level_native, level_text: s.level_text, regional: s.regional }, direction: s.level_norm > prev.level_norm ? 'up' : s.level_norm < prev.level_norm ? 'down' : 'regional', url: s.url, source_id: s.source_id, license_id: s.license_id });
    }
    last.set(s.issuer, s);
  }
  return out;
}

// Alerts: every time a government changed its advice for a place, for the alert feeds
// (/travel-advisories/alerts/). Broader than changesOf: a change of the government's own
// level counts even when the shared level stays the same (Japan Level 4 to Level 3 is
// "do not travel" either way), and so does a reissue with a new date ("updated"), except
// Japan's places with no danger level, whose feed date moves every day.
//   kind: raised | lowered | regional (parts of the country now differ, or no longer) | updated
// Several snapshots of one government on the same day become one alert (first before, last after).
const levelOf = (s) => ({ level_norm: s.level_norm, level_native: s.level_native, level_text: s.level_text, regional: s.regional });
export const ALERT_KINDS = ['raised', 'lowered', 'regional', 'updated'];
export const isLevelAlert = (a) => a.kind !== 'updated';
export function alertsOf(entityId, snapshots) {
  const last = new Map(), out = [];
  for (const s of snapshots) {
    const prev = last.get(s.issuer);
    last.set(s.issuer, s);
    if (!prev) continue;
    const merged = out.length && out.at(-1).issuer === s.issuer && out.at(-1).date === s.retrieved_at ? out.pop() : null;
    const before = merged ? merged.before : levelOf(prev);
    const dir = Math.sign(s.level_norm - before.level_norm) || Math.sign(s.level_native - before.level_native);
    const kind = dir > 0 ? 'raised' : dir < 0 ? 'lowered' : s.regional !== before.regional ? 'regional'
      : (merged || s.issued_at !== prev.issued_at) && !(s.issuer === 'jp' && s.level_native === 0) ? 'updated' : null;
    if (!kind) continue;
    out.push({
      id: `${s.retrieved_at}-${s.issuer}-${entityId}`, date: s.retrieved_at, issued_at: s.issued_at, entity_id: entityId, issuer: s.issuer, kind,
      before, after: levelOf(s), url: s.url, source_id: s.source_id, license_id: s.license_id,
    });
  }
  return out;
}
