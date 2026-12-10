// Country risk snapshot for every sovereign country (src/lib/risk.js): each indicator's
// band with the value, period, source and licence it comes from. No composite score.
import { riskTable, DIMENSIONS, BANDS } from '../../lib/risk.js';
import { SITE } from '../../lib/data.js';

export function GET() {
  const data = riskTable().map(({ entity, snap }) => ({
    entity_id: entity.id,
    name: entity.name,
    url: `${SITE}/country/${entity.id}/security/#risk`,
    raised: snap.raised,
    high: snap.high,
    indicators: snap.dims.map((d) => ({
      id: d.id, title: d.title, band: d.band.id, value: d.value, reason: d.why,
      facts: d.obs.map((o) => ({ field_key: o.field_key, value_num: o.value_num, period: o.period, source_id: o.source_id, license_id: o.license_id, release: o.release ?? null, url: o.url ?? null })),
    })),
  }));
  return new Response(JSON.stringify({
    about: 'Six published indicators per country, each banded low, moderate, elevated or high by the fixed rules in "rules". No weights and no overall score.',
    method: `${SITE}/risk/#method`,
    bands: BANDS.map((b) => b.id),
    rules: DIMENSIONS.map((d) => ({ id: d.id, title: d.title, source: d.source, rule: d.rule })),
    count: data.length,
    data,
  }));
}
