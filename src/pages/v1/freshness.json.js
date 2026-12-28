// Freshness and coverage of every source behind country pages (see /freshness/).
import { SITE } from '../../lib/data.js';
import { sourceFreshness, freshnessTotals, siteUpdated, updateLog } from '../../lib/changes.js';

export function GET() {
  const t = freshnessTotals();
  const data = sourceFreshness().filter((r) => r.facts).map((r) => ({
    id: r.source.id,
    name: `${r.source.publisher}, ${r.source.dataset}`,
    url: r.source.url,
    license: r.license ? { id: r.license.id, name: r.license.name, url: r.license.url, commercial: r.license.commercial } : { id: r.source.license_id },
    cadence: r.source.cadence ?? null,
    last_checked: r.checked,
    places: r.places,
    fields: r.fields,
    facts_shown: r.facts,
    newest_period: r.latest,
    median_year: r.medianYear,
    last_change: r.lastChange,
  }));
  return new Response(JSON.stringify({
    page: `${SITE}/freshness/`,
    // The date the data last changed or a source was last checked, whichever is later.
    data_updated: siteUpdated().date,
    update_log_url: `${SITE}/freshness/#log`,
    totals: { facts: t.facts, from_newer_sources: t.fresh, places: t.places, sources: t.sources, last_checked: t.lastChecked, by_year: Object.fromEntries(t.byYear.map((b) => [b.key, b.n])), changes_logged: t.changes, changes_last_30_days: t.changes30, change_log_starts: t.since },
    // One row per day with changes in the last 30 days, newest first.
    update_log: updateLog(30).map((d) => ({ date: d.date, values_changed: d.changes, places: d.places, fields: d.fields, sources: d.sources.map((x) => ({ id: x.id, name: x.name, values_changed: x.n })) })),
    count: data.length,
    data,
  }));
}
