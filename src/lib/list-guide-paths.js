// Paths of the "list" guides: answer pages for common searches (largest economies,
// most populous countries, landlocked countries ...). Kept apart from guides-data.js,
// which merges them into GUIDE_PATHS, so this file has no imports.
export const LIST_PATHS = {
  economies: '/largest-economies-in-the-world/',
  richest: '/richest-countries-in-the-world/',
  populous: '/most-populous-countries/',
  largest: '/largest-countries-by-area/',
  smallest: '/smallest-countries-in-the-world/',
  landlocked: '/landlocked-countries/',
  timezones: '/countries-with-the-most-time-zones/',
  lifeexp: '/life-expectancy-by-country/',
  // Added 2026-12-16 for searches where the site sat on page 2 (Search Console).
  easter: '/easter-holidays-by-country/',
  mostholidays: '/countries-with-the-most-public-holidays/',
  coastline: '/countries-with-the-longest-coastline/',
  poverty: '/extreme-poverty-by-country/',
  // Added 2026-12-17: next idea in the guides list (IANA tz data, all 9 languages).
  dst: '/daylight-saving-time-by-country/',
};
export const LIST_ORDER = Object.keys(LIST_PATHS);
// Share card file name (public/media/cards/<card>.jpg) for each list guide.
export const LIST_CARDS = Object.fromEntries(Object.entries(LIST_PATHS).map(([k, p]) => [k, p.replace(/\//g, '')]));
// The ranking each list guide is written for: ranking pages link to their guide.
export const RANK_GUIDES = {
  'economy.gdp_nominal': 'economies', 'economy.gdp_per_capita_ppp': 'richest', 'people.population': 'populous', 'geography.area': 'largest',
  'travel.time_zone_count': 'timezones', 'people.life_expectancy': 'lifeexp', 'travel.public_holiday_count': 'mostholidays',
  'geography.coastline': 'coastline', 'economy.extreme_poverty': 'poverty',
};
