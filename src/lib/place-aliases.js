// Everyday English names for places that are not their Diplomatica name or ISO code: "UK",
// "America", "Czech Republic", UN long forms. The MCP server checks these before it looks for
// names that merely start with the words asked for, so "UK" is never read as "Ukraine".
// Keys are lower case with accents and punctuation removed ("u.s." -> "u s"). No imports,
// because this runs inside the Pages Function.
export const PLACE_ALIASES = {
  // United Kingdom and United States
  uk: 'united-kingdom', 'u k': 'united-kingdom', gb: 'united-kingdom', britain: 'united-kingdom', 'great britain': 'united-kingdom',
  'united kingdom of great britain and northern ireland': 'united-kingdom',
  'u s': 'united-states', 'u s a': 'united-states', america: 'united-states', 'united states of america': 'united-states', 'the united states': 'united-states', 'the united states of america': 'united-states',
  // Common short forms and former names
  eu: 'european-union', uae: 'united-arab-emirates', 'u a e': 'united-arab-emirates', emirates: 'united-arab-emirates', drc: 'democratic-republic-of-the-congo', 'dr congo': 'democratic-republic-of-the-congo',
  'congo kinshasa': 'democratic-republic-of-the-congo', zaire: 'democratic-republic-of-the-congo', 'congo brazzaville': 'republic-of-the-congo', 'congo republic': 'republic-of-the-congo',
  car: 'central-african-republic', png: 'papua-new-guinea', holland: 'netherlands', 'the netherlands': 'netherlands', 'czech republic': 'czechia', 'ivory coast': 'cote-divoire', swaziland: 'eswatini',
  macedonia: 'north-macedonia', 'east timor': 'timor-leste', 'cape verde': 'cabo-verde', myanmar: 'burma', turkiye: 'turkey', macao: 'macau',
  vatican: 'holy-see', 'vatican city': 'holy-see', bosnia: 'bosnia-and-herzegovina', 'us virgin islands': 'virgin-islands', 'u s virgin islands': 'virgin-islands',
  // UN and World Bank long forms
  'republic of korea': 'south-korea', 'korea rep': 'south-korea', 'korea republic of': 'south-korea', 'democratic people s republic of korea': 'north-korea', dprk: 'north-korea',
  'russian federation': 'russia', 'syrian arab republic': 'syria', 'islamic republic of iran': 'iran', 'iran islamic republic of': 'iran', 'lao pdr': 'laos', 'lao people s democratic republic': 'laos',
  'people s republic of china': 'china', prc: 'china', 'republic of moldova': 'moldova', 'united republic of tanzania': 'tanzania', 'plurinational state of bolivia': 'bolivia', 'bolivarian republic of venezuela': 'venezuela',
  'brunei darussalam': 'brunei', 'federated states of micronesia': 'micronesia', 'republic of ireland': 'ireland',
};

// Names that fit more than one place equally well. Asking for one of these lists the choices.
export const AMBIGUOUS_NAMES = {
  congo: ['democratic-republic-of-the-congo', 'republic-of-the-congo'],
  korea: ['south-korea', 'north-korea'],
  palestine: ['west-bank', 'gaza-strip'],
};
