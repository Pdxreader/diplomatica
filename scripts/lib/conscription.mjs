// Mandatory military service, classified by hand from the CIA World Factbook's final
// "Military service age and obligation" text (mostly 2025). The Factbook writes this
// as free text with many patterns, so each country was read and coded once here
// rather than parsed; the Factbook's own text stays on every country page next to it.
//
// Status codes:
//   C  compulsory: all men (or all citizens) of an age group must serve
//   S  selective: the law requires service, but only some are called up (lottery,
//      draft by need, a small share of each age group)
//   N  on the books but not enforced, or suspended
//   V  no conscription: volunteers only
// Months: the conscript term the text gives, the shorter end of a range; null when the
// text gives none, or only a maximum ("up to 36 months").
// Places missing from the table had no clear answer in the text (Cambodia, Yemen ...).
export const CONSCRIPTION = {
  afghanistan: ['V'], albania: ['V'], algeria: ['C', 12], angola: ['C', 24], 'antigua-and-barbuda': ['V'],
  argentina: ['N'], armenia: ['C', 24], australia: ['V'], austria: ['C', 6], azerbaijan: ['C', 18],
  'the-bahamas': ['V'], bahrain: ['V'], bangladesh: ['V'], barbados: ['V'], belarus: ['C', 12],
  belgium: ['V'], belize: ['N'], benin: ['S', 18], bermuda: ['V'], bhutan: ['C'],
  bolivia: ['S', 12], 'bosnia-and-herzegovina': ['V'], botswana: ['V'], brazil: ['S', 12], brunei: ['V'],
  bulgaria: ['V'], 'burkina-faso': ['V'], burma: ['C', 24], burundi: ['V'], 'cabo-verde': ['S', 14],
  cameroon: ['V'], canada: ['V'], 'central-african-republic': ['V'], chad: ['C', 18], chile: ['S'],
  china: ['S', 24], colombia: ['C', 12], comoros: ['V'], 'cote-divoire': ['N'], croatia: ['C', 2],
  cuba: ['C', 24], cyprus: ['C', 14], czechia: ['V'], denmark: ['C', 11], djibouti: ['V'],
  'dominican-republic': ['V'], ecuador: ['V'], egypt: ['C', 14], 'el-salvador': ['S'], 'equatorial-guinea': ['S', 24],
  eritrea: ['C', 18], estonia: ['C', 8], eswatini: ['V'], ethiopia: ['V'], fiji: ['V'],
  finland: ['C', 5.5], france: ['V'], gabon: ['V'], georgia: ['C'], germany: ['V'],
  ghana: ['V'], greece: ['C', 12], guatemala: ['S', 12], guinea: ['S', 9], 'guinea-bissau': ['S'],
  guyana: ['V'], haiti: ['V'], 'holy-see': ['V'], honduras: ['V'], hungary: ['V'],
  india: ['V'], indonesia: ['N'], iran: ['C', 14], iraq: ['V'], ireland: ['V'],
  israel: ['C'], italy: ['V'], jamaica: ['V'], japan: ['V'], jordan: ['S', 12],
  kazakhstan: ['C', 12], kenya: ['V'], kosovo: ['V'], kuwait: ['C', 12], kyrgyzstan: ['C', 9],
  laos: ['C', 18], latvia: ['C', 11], lebanon: ['V'], lesotho: ['V'], liberia: ['V'],
  lithuania: ['C', 9], luxembourg: ['V'], madagascar: ['V'], malawi: ['V'], malaysia: ['V'],
  maldives: ['V'], mali: ['S', 24], malta: ['V'], mauritania: ['N'], mexico: ['S', 12],
  moldova: ['C', 12], mongolia: ['C', 12], montenegro: ['V'], morocco: ['C', 12], mozambique: ['S'],
  namibia: ['V'], nepal: ['V'], netherlands: ['N'], 'new-zealand': ['V'], nicaragua: ['V'],
  niger: ['S', 24], nigeria: ['V'], 'north-korea': ['C'], 'north-macedonia': ['V'], norway: ['S', 19],
  oman: ['V'], pakistan: ['V'], 'papua-new-guinea': ['V'], paraguay: ['C', 12], peru: ['V'],
  philippines: ['V'], poland: ['V'], portugal: ['V'], qatar: ['C', 4], 'republic-of-the-congo': ['V'],
  romania: ['V'], russia: ['C', 12], rwanda: ['V'], 'saint-kitts-and-nevis': ['V'], 'san-marino': ['V'],
  'sao-tome-and-principe': ['N'], 'saudi-arabia': ['V'], serbia: ['V'], seychelles: ['V'], 'sierra-leone': ['V'],
  singapore: ['C', 24], slovakia: ['V'], slovenia: ['V'], somalia: ['N'], 'south-africa': ['V'],
  'south-korea': ['C', 18], 'south-sudan': ['V'], spain: ['V'], 'sri-lanka': ['V'], sudan: ['C', 12],
  suriname: ['V'], sweden: ['S', 9], switzerland: ['C', 8], syria: ['V'], taiwan: ['C', 12],
  tajikistan: ['C'], tanzania: ['V'], thailand: ['S', 24], togo: ['V'], tonga: ['V'],
  'trinidad-and-tobago': ['V'], tunisia: ['C', 12], turkey: ['C', 6], turkmenistan: ['C', 24], uganda: ['V'],
  ukraine: ['C', 18], 'united-arab-emirates': ['C', 11], 'united-kingdom': ['V'], 'united-states': ['V'], uruguay: ['V'],
  uzbekistan: ['C', 12], vietnam: ['C', 24], zambia: ['V'], zimbabwe: ['V'],
};

// Countries whose law changed after the Factbook text: the year and the source of the code above.
export const CONSCRIPTION_UPDATE = {
  croatia: {
    period: '2026', url: 'https://www.morh.hr/en/croatia-introduces-mandatory-military-service/', release: 'Croatian Ministry of Defence: Croatia introduces mandatory military service',
    note: 'Classified by Diplomatica from the Croatian Ministry of Defence: two months of basic military training became compulsory for men in 2026. The CIA World Factbook text, written in 2025, announced the change.',
  },
};

export const CONSCRIPTION_LABEL = {
  C: 'Yes, compulsory',
  S: 'Yes, selective (only some are called up)',
  N: 'In law, but not enforced',
  V: 'No, volunteers only',
};
// A map/ranking level per status, highest = strongest obligation.
export const CONSCRIPTION_LEVEL = { V: 1, N: 2, S: 3, C: 4 };
