// Helpers shared by the main country page and its Security and conflict page.
import { getField, getSources, CATEGORIES } from './data.js';
import { fingerprint } from './display.js';

export const FACTBOOK = 'cia-factbook-final';

// Human-readable period: "2026-10" -> "Oct 2026", "2026-Q3" -> "Q3 2026", "2026-11-04" -> "4 Nov 2026".
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const showPeriod = (p) => {
  if (!p) return null;
  const s = String(p);
  let m;
  if ((m = s.match(/^(\d{4})-(\d{2})-(\d{2})$/))) return `${+m[3]} ${MON[+m[2] - 1]} ${m[1]}`;
  if ((m = s.match(/^(\d{4})-(\d{2})$/))) return `${MON[+m[2] - 1]} ${m[1]}`;
  if ((m = s.match(/^(\d{4})-Q(\d)$/))) return `Q${m[2]} ${m[1]}`;
  return s;
};
export const METHOD_NOTE = { estimate: 'estimate', forecast: 'forecast', derived: 'calculated' };
export const metaFor = (obs) => [obs.period && showPeriod(obs.period), METHOD_NOTE[obs.method]].filter(Boolean).join(', ');
export const shortSource = (obs) => {
  const s = getSources().get(obs.source_id);
  return obs.source_id === FACTBOOK ? 'CIA World Factbook, final edition' : s?.short_name ?? s?.publisher ?? obs.source_id;
};

// Fields grouped by category in catalog order, for the categories `keep` accepts. Values
// the Factbook prints twice (climate, land use, urbanization) are shown once, in their first section.
export function fieldGroups(values, keep) {
  const seen = new Set();
  return CATEGORIES.filter((c) => keep(c.id)).map((c) => ({
    ...c,
    rows: [...values.values()]
      .map((obs) => ({ obs, f: getField(obs.field_key) }))
      .filter((r) => r.f?.category === c.id)
      .sort((a, b) => (a.f.order ?? 1e6) - (b.f.order ?? 1e6))
      .filter(({ obs }) => {
        const fp = fingerprint(obs.value);
        if (fp.length > 40 && seen.has(fp)) return false;
        seen.add(fp);
        return true;
      }),
  })).filter((g) => g.rows.length);
}
