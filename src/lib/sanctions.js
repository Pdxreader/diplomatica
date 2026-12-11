// Sanctions by country: the hand-compiled list of US (OFAC), UK and UN Security Council
// programmes (data/sanctions-regimes.json, rebuilt into datasets/sanctions-regimes) and
// counts of list entries with an address in each place (datasets/ofac-sdn,
// datasets/uk-sanctions-list). Pages: /sanctions/ and /sanctions/{id}/ (security section).
import fs from 'node:fs';
import path from 'node:path';
import { getEntities, getEntity, currentValue } from './data.js';

let src;
export const sanctionsSource = () => (src ??= JSON.parse(fs.readFileSync(path.join(process.cwd(), 'data/sanctions-regimes.json'), 'utf8')));
export const AUTHORITIES = [
  { id: 'un', name: 'UN Security Council', short: 'UN', listName: 'UN Security Council sanctions committees' },
  { id: 'uk', name: 'United Kingdom', short: 'UK', listName: 'UK sanctions regimes' },
  { id: 'us', name: 'United States (OFAC)', short: 'US', listName: 'OFAC sanctions programs' },
];
export const regimes = () => sanctionsSource().regimes;
export const thematic = (auth) => regimes().filter((r) => r.authority === auth && !r.targets.length);

export function placeSanctions(id) {
  const by = Object.fromEntries(AUTHORITIES.map((a) => [a.id, regimes().filter((r) => r.authority === a.id && r.targets.includes(id))]));
  const count = by.un.length + by.uk.length + by.us.length;
  const sdn = currentValue(id, 'sanctions.us_sdn_entries');
  const ukList = currentValue(id, 'sanctions.uk_list_entries');
  const programs = currentValue(id, 'sanctions.country_programs');
  if (!count && !sdn && !ukList) return null;
  return { entity: getEntity(id), ...by, count, sdn, ukList, programs };
}

// Every place with a programme named for it or a list entry with an address there.
export const sanctionsTable = () => getEntities().filter((e) => e.kind !== 'world').map((e) => placeSanctions(e.id)).filter(Boolean);
// Places with at least one country programme get their own page.
export const sanctionsPages = () => sanctionsTable().filter((p) => p.count > 0);
export const sanctionsPath = (id) => `/sanctions/${id}/`;
