// A short, data-derived overview for /field/{key}/ pages, so each page says
// something of its own above the country list (top and bottom values, the most
// common items in list fields, the parts each entry covers), plus related fields.
import { publicFields, ranking, formatNum } from './data.js';

const median = (xs) => {
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

// "coal, grapes, tropical fruits (2023)" -> ['coal', 'grapes', 'tropical fruits']
export function listItems(text) {
  return String(text)
    .replace(/\([^)]*\)/g, '')
    .split(/[,;]/)
    .map((s) => s.trim().toLowerCase())
    .filter((s) => s && s.length <= 40 && !/\d{3,}/.test(s));
}

export function fieldSummary(f, rows) {
  const out = { lines: [], top: [], bottom: [], common: [], parts: [] };

  if (f.rankable) {
    const r = ranking(f.key);
    if (r.length >= 10) {
      out.top = r.slice(0, 3);
      out.bottom = r.slice(-3).reverse();
      const med = median(r.map((x) => x.obs.value_num));
      out.lines.push(`Across ${r.length} sovereign states the median is ${formatNum({ ...r[0].obs, value: med, value_num: med }, f)}.`);
    }
    return out;
  }

  const texts = rows.map((r) => r.obs.value?.text ?? (typeof r.obs.value === 'string' ? r.obs.value : null)).filter(Boolean);
  if (texts.length >= 20) {
    const n = new Map();
    for (const t of texts) for (const item of new Set(listItems(t))) n.set(item, (n.get(item) ?? 0) + 1);
    const common = [...n].filter(([, c]) => c >= 5).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 8);
    if (common.length >= 3) out.common = common.map(([item, count]) => ({ item, count }));
  }

  const labels = new Map();
  for (const r of rows) for (const it of r.obs.value?.items ?? []) if (it.label) labels.set(it.label, (labels.get(it.label) ?? 0) + 1);
  out.parts = [...labels].filter(([, c]) => c >= rows.length / 4).sort((a, b) => b[1] - a[1]).map(([l]) => l).slice(0, 6);
  return out;
}

export function relatedFields(f, max = 12) {
  const same = publicFields().filter((x) => x.category === f.category && x.key !== f.key);
  const byDistance = same.sort((a, b) => Math.abs((a.order ?? 0) - (f.order ?? 0)) - Math.abs((b.order ?? 0) - (f.order ?? 0)));
  return byDistance.slice(0, max).sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
}

// Answer pages written for the search behind a field ("which countries have mandatory
// military service", "public holidays by country"). The field page links to them at the
// top, so readers and search engines find the purpose-built page instead of the raw
// Factbook text (Search Console showed the field page ranking for those searches).
export const FIELD_GUIDES = {
  'military.service_age_and_obligation': ['/military-service/', 'Which countries have mandatory military service? Map and list'],
  'travel.public_holidays': ['/holidays/', 'Public holidays by country, with dates for every year'],
  'travel.public_holiday_count': ['/countries-with-the-most-public-holidays/', 'Countries with the most public holidays'],
  'government.capital': ['/capital-cities/', 'Capital cities of the world'],
  'geography.coastline': ['/countries-with-the-longest-coastline/', 'Countries with the longest coastline (and which have none)'],
  'geography.land_boundaries': ['/landlocked-countries/', 'Landlocked countries: which countries have no coastline'],
  'economy.gdp_nominal': ['/largest-economies-in-the-world/', 'The largest economies in the world'],
  'economy.gdp_ppp': ['/largest-economies-in-the-world/', 'The largest economies in the world'],
  'people.population': ['/most-populous-countries/', 'The most populous countries'],
  'geography.area': ['/largest-countries-by-area/', 'The largest countries by area'],
  'people.life_expectancy': ['/life-expectancy-by-country/', 'Life expectancy by country'],
  'economy.extreme_poverty': ['/extreme-poverty-by-country/', 'Extreme poverty by country: what it means and where it is highest'],
  'travel.time_zone_count': ['/countries-with-the-most-time-zones/', 'Countries with the most time zones'],
  'travel.daylight_saving': ['/daylight-saving-time-by-country/', 'Daylight saving time by country: which countries change their clocks, and when'],
};
