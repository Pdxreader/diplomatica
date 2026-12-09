// Country risk snapshot: six published indicators, each put in one of four bands by a
// fixed, public rule. No hidden weights and no single score: every band shows the value
// it comes from, with that value's source, licence and period (the /risk/ page explains
// the rules). The values themselves are ordinary observations from datasets/.
import { currentValue, ranking, getEntities, formatNum, getField } from './data.js';

export const BANDS = [
  { id: 'low', label: 'Low' },
  { id: 'moderate', label: 'Moderate' },
  { id: 'elevated', label: 'Elevated' },
  { id: 'high', label: 'High' },
];
const band = (i) => BANDS[i];

// Quartile cut points of a score among sovereign states (latest value for each).
const cuts = new Map();
function quartiles(key) {
  if (!cuts.has(key)) {
    const v = ranking(key).map((r) => r.obs.value_num).sort((a, b) => a - b);
    const at = (p) => v[Math.min(v.length - 1, Math.floor(p * v.length))];
    cuts.set(key, v.length >= 20 ? { q1: at(0.25), q2: at(0.5), q3: at(0.75), n: v.length } : null);
  }
  return cuts.get(key);
}

// A WGI score: bottom quarter of countries is high risk, top quarter low.
function scoreDim(id, title, key, what) {
  return (entityId) => {
    const obs = currentValue(entityId, key);
    const q = quartiles(key);
    if (!obs || obs.value_num == null || !q) return null;
    const n = obs.value_num;
    const i = n < q.q1 ? 3 : n < q.q2 ? 2 : n < q.q3 ? 1 : 0;
    const where = ['top quarter', 'second quarter', 'third quarter', 'bottom quarter'][i];
    return { id, title, key, band: band(i), value: formatNum(obs, getField(key)), why: `${what} score in the ${where} of ${q.n} countries.`, obs: [obs] };
  };
}

export const DIMENSIONS = [
  {
    id: 'conflict', title: 'Armed conflict', source: 'UCDP',
    rule: 'High: a war (a state-based conflict with 1,000 or more battle deaths) on its territory, or 1,000 or more deaths in all organized violence, in the latest year UCDP covers. Elevated: a minor armed conflict (25 to 999 battle deaths) or 100 to 999 deaths. Moderate: 1 to 99 deaths. Low: none recorded.',
    get(entityId) {
      const st = currentValue(entityId, 'conflict.status');
      const d = currentValue(entityId, 'conflict.deaths_total');
      if (!st && !d) return null;
      const level = st?.value_num ?? 0;
      const deaths = d?.value_num ?? 0;
      const i = level === 2 || deaths >= 1000 ? 3 : level === 1 || deaths >= 100 ? 2 : deaths >= 1 ? 1 : 0;
      const value = d ? `${deaths.toLocaleString('en-US')} deaths (${d.period})` : st.value.text;
      const why = level === 2 ? 'A war on its territory.' : level === 1 ? 'A minor armed conflict on its territory.' : deaths ? 'Deaths in organized violence, no state-based armed conflict.' : 'No deaths in organized violence recorded.';
      return { id: 'conflict', title: 'Armed conflict', key: d ? 'conflict.deaths_total' : 'conflict.status', band: band(i), value, why, obs: [st, d].filter(Boolean) };
    },
  },
  { id: 'stability', title: 'Political stability', source: 'World Bank WGI', key: 'governance.political_stability',
    rule: 'World Bank governance score for political stability and absence of violence (0-100). Bottom quarter of countries: high; third quarter: elevated; second quarter: moderate; top quarter: low.',
    get: scoreDim('stability', 'Political stability', 'governance.political_stability', 'Political stability') },
  { id: 'law', title: 'Rule of law', source: 'World Bank WGI', key: 'governance.rule_of_law',
    rule: 'World Bank rule of law score (0-100), banded by quarter of countries in the same way.',
    get: scoreDim('law', 'Rule of law', 'governance.rule_of_law', 'Rule of law') },
  { id: 'corruption', title: 'Corruption', source: 'World Bank WGI', key: 'governance.control_of_corruption',
    rule: 'World Bank control of corruption score (0-100), banded by quarter of countries in the same way (a low score means more corruption, so higher risk).',
    get: scoreDim('corruption', 'Corruption', 'governance.control_of_corruption', 'Control of corruption') },
  { id: 'us-travel', title: 'US travel advisory', source: 'US State Department', key: 'travel.us_advisory_level',
    rule: 'US State Department advisory level: 1 low, 2 moderate, 3 elevated (reconsider travel), 4 high (do not travel).',
    get(entityId) {
      const obs = currentValue(entityId, 'travel.us_advisory_level');
      if (!obs || obs.value_num == null) return null;
      return { id: 'us-travel', title: 'US travel advisory', key: obs.field_key, band: band(Math.max(0, Math.min(3, obs.value_num - 1))), value: `Level ${obs.value_num}`, why: obs.value?.text ?? '', obs: [obs] };
    } },
  { id: 'uk-travel', title: 'UK travel advice', source: 'UK FCDO', key: 'travel.uk_fcdo_advice',
    rule: 'UK FCDO warnings: none, low; against all but essential travel to parts, moderate; against all travel to parts or all but essential travel to the whole country, elevated; against all travel to the whole country, high.',
    get(entityId) {
      const obs = currentValue(entityId, 'travel.uk_fcdo_advice');
      if (!obs || obs.value_num == null) return null;
      const i = obs.value_num >= 4 ? 3 : obs.value_num >= 3 ? 2 : obs.value_num >= 1 ? 1 : 0;
      return { id: 'uk-travel', title: 'UK travel advice', key: obs.field_key, band: band(i), value: ['No warnings', 'Warnings for some areas', 'Warnings for some areas', 'Serious warnings', 'Against all travel'][obs.value_num] ?? '', why: obs.value?.text ?? '', obs: [obs] };
    } },
];

export function riskSnapshot(entityId) {
  const dims = DIMENSIONS.map((d) => d.get(entityId)).filter(Boolean);
  if (dims.length < 3) return null;
  const raised = dims.filter((d) => d.band.id === 'high' || d.band.id === 'elevated');
  return { dims, raised: raised.length, high: dims.filter((d) => d.band.id === 'high').length };
}

// Every sovereign country with a snapshot, most raised indicators first.
export function riskTable() {
  const order = { high: 3, elevated: 2, moderate: 1, low: 0 };
  return getEntities()
    .filter((e) => e.kind === 'sovereign')
    .map((e) => ({ entity: e, snap: riskSnapshot(e.id) }))
    .filter((r) => r.snap)
    .map((r) => ({ ...r, score: r.snap.dims.reduce((s, d) => s + order[d.band.id], 0) }))
    .sort((a, b) => b.snap.high - a.snap.high || b.snap.raised - a.snap.raised || b.score - a.score || a.entity.name.localeCompare(b.entity.name));
}
