// The CIA wrote the Factbook for US readers: capital times are relative to Washington, DC,
// areas are compared only with US places, and since 2025 it says "Gulf of America".
// These rules reword those lines when pages and the API read them. The stored
// Factbook row in datasets/cia-factbook is never changed. See /methodology/#neutral.

// Checked corrections edit a Factbook entry and keep the rest of its text, so they count too.
const FACTBOOK_TEXT = new Set(['cia-factbook-final', 'checked-corrections']);

// "UTC+1 (6 hours ahead of Washington, DC, during Standard Time)" -> "UTC+1 (standard time)".
const VS_WASHINGTON = /\s*\((?:[^()]*\b(?:ahead of|behind)|same time as) Washington, D\.?C\.?[^()]*\)/;
// The Factbook gives these two capitals' daylight saving offset, which its comparison hid.
const SUMMER_OFFSET = {
  australia: 'UTC+10 (standard time); UTC+11 during daylight saving time',
  chile: 'UTC-4 (standard time); UTC-3 during daylight saving time',
};

// Well-known countries of every size and region, used as yardsticks for area.
export const SIZE_REFERENCES = [
  'russia', 'australia', 'india', 'argentina', 'kazakhstan', 'algeria', 'saudi-arabia', 'mexico', 'indonesia', 'iran',
  'mongolia', 'peru', 'south-africa', 'colombia', 'egypt', 'nigeria', 'turkey', 'france', 'thailand', 'spain', 'sweden',
  'japan', 'germany', 'vietnam', 'italy', 'new-zealand', 'united-kingdom', 'ghana', 'greece', 'south-korea', 'portugal',
  'austria', 'ireland', 'sri-lanka', 'costa-rica', 'denmark', 'switzerland', 'belgium', 'israel', 'jamaica', 'cyprus',
  'luxembourg', 'mauritius', 'singapore', 'malta', 'liechtenstein', 'san-marino', 'monaco',
];

// The Factbook's own comparison contradicts the area it gives for these two (26 and 142 sq km
// against Washington, D.C. at 177), so only ours is shown.
const WRONG_US_SIZE = new Set(['tuvalu', 'wallis-and-futuna']);
// The Factbook's area for these islands (948 sq km) and its comparison (about 440) disagree,
// so we add no second comparison.
const UNCLEAR_AREA = new Set(['turks-and-caicos-islands']);

export function sizePhrase(area, refArea, name) {
  const r = area / refArea;
  if (r >= 0.97 && r <= 1.03) return `about the same size as ${name}`;
  if (r > 1.03 && r < 1.15) return `slightly larger than ${name}`;
  if (r > 0.87 && r < 0.97) return `slightly smaller than ${name}`;
  if (r >= 1.15) return `about ${r >= 10 ? Math.round(r) : Number(r.toFixed(1))} times the size of ${name}`;
  const pct = r * 100;
  return `about ${pct < 10 ? Number(pct.toFixed(1)) : Math.round(pct)}% of the size of ${name}`;
}

// Total area, or land area where a fifth or more of the total is water (the Virgin
// Islands' total is mostly sea), so the yardstick matches the land people picture.
export function sizeBasis(row) {
  const total = row?.value_num;
  if (!total) return null;
  const part = (label) => {
    const m = String(row.value?.items?.find((i) => i.label === label)?.text ?? '').match(/^([\d.,]+)( million)? sq km/);
    return m ? Number(m[1].replace(/,/g, '')) * (m[2] ? 1e6 : 1) : null;
  };
  const land = part('land'), water = part('water');
  // The parts must add up: some entries give the land area of one island only.
  const whole = land && water != null && Math.abs(land + water - total) < total * 0.02;
  return whole && land < total * 0.8 ? { sqkm: land, basis: 'land' } : { sqkm: total, basis: 'total' };
}

const mapText = (node, fn) => {
  if (!node || typeof node !== 'object') return node;
  const out = { ...node };
  for (const k of ['text', 'note']) if (typeof out[k] === 'string') out[k] = fn(out[k]);
  if (Array.isArray(out.items)) out.items = out.items.map((i) => mapText(i, fn));
  return out;
};
const withNote = (row, value, note) => ({ ...row, value, note: [row.note, note].filter(Boolean).join(' ') });

// Rewords one entity's current values in place. areaOf(id) gives { sqkm, basis } (see sizeBasis);
// nameOf(id) gives a country's name as used in a sentence.
export function neutralize(entityId, best, { areaOf, nameOf }) {
  if (entityId === 'united-states') return;
  const cia = (key) => { const r = best.get(key); return FACTBOOK_TEXT.has(r?.source_id) ? r : null; };

  const capital = cia('government.capital');
  if (capital?.value?.items) {
    const dst = /^\s*\+/.test(capital.value.items.find((i) => i.label === 'daylight saving time')?.text ?? '');
    best.set('government.capital', {
      ...capital,
      value: {
        ...capital.value,
        items: capital.value.items.map((i) => (i.label === 'time difference' && VS_WASHINGTON.test(i.text ?? '')
          ? { ...i, text: SUMMER_OFFSET[entityId] ?? i.text.replace(VS_WASHINGTON, dst ? ' (standard time)' : '') } : i)),
      },
    });
  }

  const size = cia('geography.area_comparative');
  const area = areaOf(entityId);
  // Entries that list several islands one by one have no single size to compare.
  if (size?.value?.text && !size.value.text.includes('<strong>') && area && !UNCLEAR_AREA.has(entityId)) {
    const gap = (id) => Math.abs(Math.log(area.sqkm / areaOf(id).sqkm));
    // The Factbook means the US state; readers elsewhere think of the country.
    const theirs = size.value.text.replaceAll('Georgia', 'the US state of Georgia');
    const ref = SIZE_REFERENCES.filter((id) => id !== entityId && areaOf(id)).sort((a, b) => gap(a) - gap(b))[0];
    if (ref) {
      const phrase = sizePhrase(area.sqkm, areaOf(ref).sqkm, nameOf(ref));
      best.set('geography.area_comparative', withNote(size,
        { ...size.value, text: [area.basis === 'land' ? `land area is ${phrase}` : phrase, WRONG_US_SIZE.has(entityId) ? null : theirs].filter(Boolean).join('; ') },
        `The comparison with ${nameOf(ref)} is Diplomatica's, from the Factbook's areas.${WRONG_US_SIZE.has(entityId) ? ` It replaces the Factbook's "${size.value.text}", which does not match the area it gives.` : ''}`));
    }
  }

  for (const [key, row] of best) {
    if (!FACTBOOK_TEXT.has(row.source_id) || !JSON.stringify(row.value ?? '').includes('Gulf of America')) continue;
    best.set(key, withNote(row, mapText(row.value, (s) => s.replaceAll('Gulf of America', 'Gulf of Mexico')),
      'The Factbook\'s final edition says "Gulf of America", the US government\'s name for the Gulf of Mexico.'));
  }
}
