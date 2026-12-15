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
};
export const LIST_ORDER = Object.keys(LIST_PATHS);
// Share card file name (public/media/cards/<card>.jpg) for each list guide.
export const LIST_CARDS = Object.fromEntries(Object.entries(LIST_PATHS).map(([k, p]) => [k, p.replace(/\//g, '')]));
