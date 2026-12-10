// GET /v1/currencies/history.json: units of each currency per US dollar, five years,
// as two column tables (daily and weekly sources). Used by /currencies/compare/.
import { getCurrencies } from '../../../lib/finance.js';

export function GET() {
  const cur = getCurrencies().filter((c) => c.series?.pts.length);
  const last = cur.reduce((m, c) => (c.series.pts.at(-1)[0] > m ? c.series.pts.at(-1)[0] : m), '');
  const cut = last ? new Date(Date.parse(last) - 5 * 366 * 864e5).toISOString().slice(0, 10) : '';
  const table = (list) => {
    const dates = [...new Set(list.flatMap((c) => c.series.pts.map((p) => p[0])))].filter((d) => d >= cut).sort();
    const series = Object.fromEntries(list.map((c) => { const m = new Map(c.series.pts); return [c.code, dates.map((d) => (m.has(d) ? Number(m.get(d).toPrecision(6)) : null))]; }));
    return { dates, series };
  };
  const body = {
    about: 'Units of currency per 1 US dollar. Cross rates calculated by Diplomatica from ECB euro reference rates and Narodowy Bank Polski average rates (nbp.pl). See /v1/currencies.json for sources and licenses.',
    daily: table(cur.filter((c) => c.series.freq === 'daily')),
    weekly: table(cur.filter((c) => c.series.freq === 'weekly')),
  };
  return new Response(JSON.stringify(body), { headers: { 'Content-Type': 'application/json; charset=utf-8' } });
}
