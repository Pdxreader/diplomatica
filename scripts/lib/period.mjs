// Which year a Factbook entry describes.
//
// The Factbook dates its figures in brackets: "(2024 est.)", "(2023)", or a label that ends in
// a year ("Public debt 2013"). Its prose has bracketed years too, but those date an event, not
// the data: "colonial wars (1916-1917)", "Independence Day, 28 November (1912)", "President X
// (since 2 May 2023)". Reading those as the period made citations like "Background (1917)".

// Fields whose bare "(1974)" is the year something happened, never the year of the data.
export const EVENT_FIELDS = new Set([
  'intro.background', 'space.key_space_program_milestones', 'geography.maritime_claims',
  'government.capital', 'government.citizenship', 'government.constitution', 'government.country_name', 'government.dependency_status',
  'government.dependent_areas', 'government.executive_branch', 'government.government_type', 'government.independence', 'government.judicial_branch',
  'government.national_anthem_s', 'government.national_coat_of_arms', 'government.national_holiday', 'government.political_parties',
]);

const YEAR = '((?:19|20)\\d{2})';
const LABEL_YEAR = new RegExp(`\\b${YEAR}\\s*$`);
// "(2024 est.)", "(mid-2021 est.)", "(FY2017/18 est.)": anything marked as an estimate.
const ESTIMATE = new RegExp(`\\((?:[^()]*?\\b)?${YEAR}\\s*est\\.?\\)`, 'g');
// "(2023)", "(as of 2024)", "(as of Jan 2025)": the brackets hold the date and nothing else.
const DATED = new RegExp(`\\((?:as of (?:[A-Z][a-z]+\\.? )?)?${YEAR}\\)`, 'g');

// The latest year an entry (text, or an object of labelled parts) describes, or null.
// Years after the final edition are plans or typing errors, so they are left out.
export function latestPeriod(node, fieldKey) {
  const years = [];
  const walk = (n, label = '') => {
    const m = label.match(LABEL_YEAR);
    if (m) years.push(+m[1]);
    if (typeof n === 'string') {
      for (const x of n.matchAll(ESTIMATE)) years.push(+x[1]);
      if (!EVENT_FIELDS.has(fieldKey)) for (const x of n.matchAll(DATED)) years.push(+x[1]);
    } else if (n && typeof n === 'object') {
      for (const [k, v] of Object.entries(n)) walk(v, k);
    }
  };
  walk(node);
  const valid = years.filter((y) => y <= 2026);
  return valid.length ? String(Math.max(...valid)) : null;
}
