// The USDA PSD commodities and measures Diplomatica publishes (scripts/refresh/usda-psd.mjs).
// Field keys are agriculture.<commodity>_<measure> and never change once published:
// add commodities, don't rename them. The site reads the same list (src/lib/food.js).
//
// `match` picks the PSD Commodity_Description; `attrs` lists PSD Attribute_Description
// names in order of preference, per measure (see datasets/usda-psd/catalog.json).

export const MEASURES = [
  { id: 'production', label: 'Production', attrs: ['Production', 'Total Production'] },
  { id: 'consumption', label: 'Domestic use', attrs: ['Domestic Consumption', 'Total Dom. Cons.', 'Total Use', 'Total Disappearance', 'Dom. Consump'] },
  { id: 'imports', label: 'Imports', attrs: ['Imports', 'TY Imports', 'Total Imports'] },
  { id: 'exports', label: 'Exports', attrs: ['Exports', 'TY Exports', 'Total Exports'] },
];

export const COMMODITIES = [
  { id: 'wheat', label: 'Wheat', group: 'grains', match: /^Wheat$/i, psd: 'Wheat' },
  { id: 'corn', label: 'Corn (maize)', group: 'grains', match: /^Corn$/i, psd: 'Corn' },
  { id: 'rice', label: 'Rice', group: 'grains', match: /^Rice, Milled$/i, psd: 'Rice, Milled',
    note: 'Milled rice (white rice, after husking and polishing).' },
  { id: 'barley', label: 'Barley', group: 'grains', match: /^Barley$/i, psd: 'Barley' },
  { id: 'sorghum', label: 'Sorghum', group: 'grains', match: /^Sorghum$/i, psd: 'Sorghum' },
  { id: 'soybeans', label: 'Soybeans', group: 'oilseeds', match: /^Oilseed, Soybean$/i, psd: 'Oilseed, Soybean',
    attrs: { consumption: ['Total Dom. Cons.', 'Domestic Consumption', 'Crush'] } },
  { id: 'rapeseed', label: 'Rapeseed (canola)', group: 'oilseeds', match: /^Oilseed, Rapeseed$/i, psd: 'Oilseed, Rapeseed',
    attrs: { consumption: ['Total Dom. Cons.', 'Domestic Consumption', 'Crush'] } },
  { id: 'palm_oil', label: 'Palm oil', group: 'oilseeds', match: /^Oil, Palm$/i, psd: 'Oil, Palm',
    attrs: { consumption: ['Domestic Consumption', 'Total Dom. Cons.', 'Industrial Dom. Cons.'] } },
  { id: 'sugar', label: 'Sugar', group: 'tropical', match: /^Sugar, Centrifugal$/i, psd: 'Sugar, Centrifugal',
    note: 'Centrifugal sugar (cane and beet), raw value.',
    attrs: { production: ['Total Sugar Production', 'Production'], consumption: ['Total Disappearance', 'Human Dom. Consumption', 'Domestic Consumption'], imports: ['Total Imports', 'Imports'], exports: ['Total Exports', 'Exports'] } },
  { id: 'coffee', label: 'Coffee', group: 'tropical', match: /^Coffee, Green$/i, psd: 'Coffee, Green',
    note: 'Green (unroasted) coffee; imports and exports include roasted and soluble coffee in green-bean equivalent.',
    attrs: { production: ['Production', 'Arabica Production'], consumption: ['Domestic Consumption', 'Dom. Consumption', 'Rst,Ground Dom. Consum'], imports: ['Imports', 'Bean Imports'], exports: ['Exports', 'Bean Exports'] } },
  { id: 'cotton', label: 'Cotton', group: 'tropical', match: /^Cotton$/i, psd: 'Cotton',
    note: 'Cotton lint (fibre, without seeds).',
    attrs: { consumption: ['Domestic Use', 'Domestic Consumption'] } },
  { id: 'beef', label: 'Beef and veal', group: 'meat', match: /^Meat, Beef and Veal$/i, psd: 'Meat, Beef and Veal',
    note: 'Carcass weight equivalent.',
    attrs: { production: ['Production', 'Total Production'], consumption: ['Domestic Consumption', 'Total Dom. Cons.', 'Dom. Consumption'] } },
  { id: 'pork', label: 'Pork', group: 'meat', match: /^Meat, Swine$/i, psd: 'Meat, Swine',
    note: 'Carcass weight equivalent.',
    attrs: { production: ['Production', 'Total Production'], consumption: ['Domestic Consumption', 'Total Dom. Cons.', 'Dom. Consumption'] } },
  { id: 'chicken', label: 'Chicken', group: 'meat', match: /^Meat, Chicken$/i, psd: 'Meat, Chicken',
    note: 'Ready-to-cook weight.',
    attrs: { production: ['Production', 'Total Production'], consumption: ['Domestic Consumption', 'Total Dom. Cons.', 'Dom. Consumption'] } },
];

export const fieldKey = (commodity, measure) => `agriculture.${commodity}_${measure}`;
