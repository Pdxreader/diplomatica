#!/usr/bin/env node
// Builds data/currencies.json: every currency in use and the places that use it.
// The currency of each place comes from the CIA World Factbook's "Exchange rates"
// entry (public domain), corrected below where the Factbook uses an outdated ISO 4217
// code or where the currency changed after its final edition (February 2026).
// Names, symbols and decimal places come from the Unicode CLDR data built into
// Node (Intl), so they are available in every language the site may add.
//
//   npm run build:currencies
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, writeJson } from './lib.mjs';

// Old or non-ISO codes in the Factbook text -> current ISO 4217 code.
export const CODE_FIXES = {
  AFA: 'AFN', GHC: 'GHS', MRO: 'MRU', MZM: 'MZN', RMB: 'CNY', SAT: 'WST', SLL: 'SLE', STD: 'STN',
  TMM: 'TMT', VEB: 'VES', ZMK: 'ZMW', ZWD: 'ZWG', IMP: 'GBP', JEP: 'GBP', GGP: 'GBP',
};
// Places whose currency the Factbook text does not name with a code, or that changed.
export const PLACE_FIXES = {
  bulgaria: 'EUR', // joined the euro on 1 January 2026
  curacao: 'XCG', 'sint-maarten': 'XCG', // Caribbean guilder replaced the Netherlands Antillean guilder on 31 March 2025
  kuwait: 'KWD', thailand: 'THB', eswatini: 'SZL', aruba: 'AWG', belarus: 'BYN', guernsey: 'GBP',
  akrotiri: 'EUR', dhekelia: 'EUR', 'gaza-strip': 'ILS',
  'united-states': 'USD', 'puerto-rico': 'USD', guam: 'USD', 'american-samoa': 'USD', 'northern-mariana-islands': 'USD',
  'virgin-islands': 'USD', 'british-virgin-islands': 'USD', 'turks-and-caicos-islands': 'USD', ecuador: 'USD',
  'el-salvador': 'USD', 'timor-leste': 'USD', 'marshall-islands': 'USD', micronesia: 'USD', palau: 'USD',
  'british-indian-ocean-territory': 'USD',
};
// Currencies Node's CLDR data may not name yet.
const NAME_FALLBACK = { XCG: 'Caribbean guilder', ZWG: 'Zimbabwe Gold', SLE: 'Sierra Leonean leone', VES: 'Venezuelan bolívar' };
// Where one place clearly issues a shared currency.
const ISSUER = { USD: 'united-states', GBP: 'united-kingdom', AUD: 'australia', NZD: 'new-zealand', DKK: 'denmark', CHF: 'switzerland', NOK: 'norway', MAD: 'morocco', ILS: 'israel', XCG: 'curacao', ANG: 'curacao' };
// Issuing institutions for shared currencies with no single issuing country.
const UNION = {
  EUR: 'European Central Bank and the euro area national central banks',
  XOF: 'Central Bank of West African States (BCEAO)',
  XAF: 'Bank of Central African States (BEAC)',
  XCD: 'Eastern Caribbean Central Bank',
  XPF: 'Institut d’émission d’outre-mer (IEOM)',
  XCG: 'Central Bank of Curaçao and Sint Maarten',
};

export function currencyOf(text) {
  const m = String(text ?? '').match(/\(([A-Z]{3})\)/);
  return m ? (CODE_FIXES[m[1]] ?? m[1]) : null;
}

export function info(code, lang = 'en') {
  let name = NAME_FALLBACK[code];
  try { const n = new Intl.DisplayNames([lang], { type: 'currency' }).of(code); if (n && n !== code) name = n; } catch {}
  let symbol = code, narrow = code, digits = 2;
  try {
    const nf = new Intl.NumberFormat(lang, { style: 'currency', currency: code });
    digits = nf.resolvedOptions().maximumFractionDigits;
    symbol = nf.formatToParts(1).find((p) => p.type === 'currency')?.value ?? code;
    narrow = new Intl.NumberFormat(lang, { style: 'currency', currency: code, currencyDisplay: 'narrowSymbol' }).formatToParts(1).find((p) => p.type === 'currency')?.value ?? code;
  } catch {}
  return { name: name ?? code, symbol, narrow_symbol: narrow, minor_units: digits };
}

function main() {
  const entities = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/entities.json'), 'utf8'));
  const pop = new Map();
  const byCode = new Map();
  for (const e of entities) {
    const f = path.join(ROOT, 'datasets/cia-factbook/observations', `${e.id}.json`);
    if (!fs.existsSync(f)) continue;
    const rows = JSON.parse(fs.readFileSync(f, 'utf8'));
    const ex = rows.find((r) => r.field_key === 'economy.exchange_rates');
    pop.set(e.id, rows.find((r) => r.field_key === 'people.population')?.value_num ?? 0);
    const text = ex?.value?.items?.[0]?.text ?? ex?.value?.text ?? '';
    const code = PLACE_FIXES[e.id] ?? currencyOf(text);
    if (!code) continue;
    if (!byCode.has(code)) byCode.set(code, []);
    byCode.get(code).push(e.id);
  }
  const out = [...byCode.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([code, places]) => {
    places.sort((a, b) => (pop.get(b) ?? 0) - (pop.get(a) ?? 0));
    const sovereign = places.filter((id) => entities.find((e) => e.id === id)?.kind === 'sovereign');
    const issuer = ISSUER[code] ?? (places.length === 1 || (sovereign.length === 1 && !UNION[code]) ? (sovereign[0] ?? places[0]) : null);
    return { code, ...info(code), issuer_entity: issuer, issuer_name: UNION[code] ?? null, places };
  });
  writeJson('data/currencies.json', { note: 'Built by npm run build:currencies from the CIA World Factbook (public domain) with ISO 4217 corrections; names and symbols from Unicode CLDR.', built: new Date().toISOString().slice(0, 10), currencies: out });
  console.log(`currencies: ${out.length}`);
}

if (import.meta.url === `file://${process.argv[1]}`) main();
