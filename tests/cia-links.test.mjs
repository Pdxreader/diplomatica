// The dead CIA World Factbook link resolver: every URL shape it claims to know lands on a
// page that exists, every place and field resolves, and the API, redirects and MCP tool agree.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ciaLinkMap } from '../src/lib/cia-link-map.js';
import { resolveCiaLink, placeFromSlug, parseCiaUrl } from '../src/lib/cia-links.js';
import { createCiaLinks } from '../src/api/cia-link.js';
import { getEntities, getField, publicFields, getFields } from '../src/lib/data.js';

const M = ciaLinkMap();
const r = (u, lang) => resolveCiaLink(u, M, { lang });
const L = 'https://www.cia.gov/library/publications/the-world-factbook';
const N = 'https://www.cia.gov/the-world-factbook';

test('known links land on the matching page', () => {
  const cases = [
    [`${L}/geos/fr.html`, '/country/france/', 'exact'],
    [`${L}/geos/countrytemplate_gm.html`, '/country/germany/', 'exact'],
    [`${L}/geos/print/country/countrypdf_ja.pdf`, '/country/japan/', 'exact'],
    [`${L}/geos/xx.html`, '/country/world/', 'exact'],
    [`${L}/fields/2119.html#ja`, '/country/japan/#people.population', 'exact'],
    [`${L}/fields/2119.html`, '/field/people.population/', 'exact'],
    ['https://www.cia.gov/library/publications/resources/the-world-factbook/fields/335.html', '/field/people.population/', 'exact'],
    [`${L}/rankorder/2004rank.html`, '/rank/economy.gdp_per_capita_ppp/', 'exact'],
    [`${L}/rankorder/rankorderguide.html`, '/rank/', 'exact'],
    [`${L}/appendix/appendix-d.html`, '/country-codes/', 'exact'],
    [`${L}/docs/notesanddefs.html?fieldkey=2102&term=Life%20expectancy%20at%20birth`, '/field/people.life_expectancy/', 'exact'],
    [`${L}/index.html`, '/', 'exact'],
    ['http://www.odci.gov/cia/publications/factbook/geos/uk.html', '/country/united-kingdom/', 'exact'],
    ['https://web.archive.org/web/20190101000000/https://www.cia.gov/library/publications/the-world-factbook/geos/gm.html', '/country/germany/', 'exact'],
    [`${N}/`, '/', 'exact'],
    [`${N}/countries/`, '/countries/', 'exact'],
    [`${N}/countries/korea-south/`, '/country/south-korea/', 'exact'],
    [`${N}/countries/korea-north/`, '/country/north-korea/', 'exact'],
    [`${N}/countries/congo-democratic-republic-of-the/#economy`, '/country/democratic-republic-of-the-congo/#economy', 'exact'],
    [`${N}/countries/congo-republic-of-the/`, '/country/republic-of-the-congo/', 'exact'],
    [`${N}/countries/bahamas-the/`, '/country/the-bahamas/', 'exact'],
    [`${N}/countries/gambia-the/`, '/country/the-gambia/', 'exact'],
    [`${N}/countries/micronesia-federated-states-of/`, '/country/micronesia/', 'exact'],
    [`${N}/countries/turkey-turkiye/`, '/country/turkey/', 'exact'],
    [`${N}/countries/holy-see-vatican-city/`, '/country/holy-see/', 'exact'],
    [`${N}/countries/falkland-islands-islas-malvinas/`, '/country/falkland-islands/', 'exact'],
    [`${N}/countries/british-virgin-islands/`, '/country/british-virgin-islands/', 'exact'],
    [`${N}/countries/virgin-islands/`, '/country/virgin-islands/', 'exact'],
    [`${N}/countries/equatorial-guinea/`, '/country/equatorial-guinea/', 'exact'],
    [`${N}/countries/south-sudan/`, '/country/south-sudan/', 'exact'],
    [`${N}/countries/united-states/#military-and-security`, '/country/united-states/security/#military', 'exact'],
    [`${N}/countries/france/summaries`, '/country/france/', 'close'],
    [`${N}/oceans/atlantic-ocean/`, '/country/atlantic-ocean/', 'exact'],
    [`${N}/field/population/`, '/field/people.population/', 'exact'],
    [`${N}/field/real-gdp-per-capita/country-comparison`, '/rank/economy.gdp_per_capita_ppp/', 'exact'],
    [`${N}/about/archives/2023/countries/france/`, '/country/france/', 'exact'],
    [`${N}/references/guide-to-country-comparisons/`, '/rank/', 'exact'],
  ];
  for (const [u, path, match] of cases) {
    const x = r(u);
    assert.equal(x.path, path, u);
    assert.equal(x.match, match, u);
  }
  assert.equal(r(`${N}/about/archives/2023/countries/france/`).edition, '2023');
  assert.equal(r(`${L}/geos/fr.html`).edition, 'earlier');
  assert.equal(r(`${N}/countries/france/`).edition, 'final');
});

test('translated pages get the language prefix; English-only pages do not', () => {
  assert.equal(r(`${L}/geos/fr.html`, 'ja').path, '/ja/country/france/');
  assert.equal(r(`${L}/rankorder/2004rank.html`, 'de').path, '/de/rank/economy.gdp_per_capita_ppp/');
  assert.equal(r(`${N}/field/population/`, 'es').path, '/field/people.population/');
  assert.equal(r(`${N}/countries/united-states/#military-and-security`, 'fr').path, '/country/united-states/security/#military');
});

test('unknown and foreign links fail softly', () => {
  assert.equal(r('https://example.com/geos/fr.html').ok, false);
  assert.equal(r('not a link at all').ok, false);
  const gone = r(`${L}/geos/nt.html`); // Netherlands Antilles, dissolved 2010
  assert.equal(gone.match, 'none');
  assert.match(gone.archive, /^https:\/\/web\.archive\.org\/web\/2020\/https:\/\/www\.cia\.gov\//);
  assert.equal(parseCiaUrl('<https://www.cia.gov/the-world-factbook/countries/peru/>.').path, '/the-world-factbook/countries/peru/');
});

test('every place resolves by its GEC code and by its own id as a CIA slug', () => {
  for (const e of getEntities()) {
    if (e.gec) assert.equal(r(`${L}/geos/${e.gec.toLowerCase()}.html`).place, e.id, e.gec);
    assert.equal(placeFromSlug(e.id, M), e.id);
  }
  for (const [slug, id] of Object.entries(M.aliases)) assert.ok(getEntities().some((e) => e.id === id), `${slug} -> ${id}`);
});

test('old field numbers and slugs point at real fields, and most old numbers are known', () => {
  for (const key of [...Object.values(M.field_numbers), ...Object.values(M.field_slugs)]) assert.ok(getField(key), key);
  const known = Object.keys(M.field_numbers).length, all = known + Object.keys(M.field_names).length;
  assert.ok(known / all > 0.85, `${known}/${all}`);
  // Every public field is reachable by the slug the 2021-2026 site used for it.
  const slug = (s) => s.toLowerCase().replace(/[’']/g, '').replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  for (const f of publicFields()) if (f.factbook_name) assert.ok(M.field_slugs[slug(f.factbook_name)], f.key);
  // Field and rank paths only where the pages exist.
  const pub = new Set(publicFields().map((f) => f.key));
  const rank = new Set(getFields().filter((f) => f.rankable && f.tier !== 'premium').map((f) => f.key));
  for (const n of Object.keys(M.field_numbers)) {
    const x = r(`${L}/rankorder/${n}rank.html`);
    const k = x.path.match(/^\/(field|rank)\/([^/]+)\/$/);
    if (k) assert.ok(k[1] === 'field' ? pub.has(k[2]) : rank.has(k[2]), x.path);
  }
});

test('API: JSON for one or many links, and 301s for the cia.gov path mirror', async () => {
  const h = createCiaLinks(async () => M);
  const one = await (await h(new Request(`https://diplomatica.io/v1/cia-link?url=${encodeURIComponent(`${L}/geos/fr.html`)}`))).json();
  assert.equal(one.url, 'https://diplomatica.io/country/france/');
  assert.equal(one.place.name, 'France');
  assert.match(one.cite, /Central Intelligence Agency\. France\. The World Factbook \(final edition\), 2026\. Diplomatica Factbook, https:\/\/diplomatica\.io\/country\/france\//);
  const many = await (await h(new Request(`https://diplomatica.io/v1/cia-link?lang=es&url=${encodeURIComponent(`${N}/countries/peru/`)}&url=nope`))).json();
  assert.equal(many.count, 2);
  assert.equal(many.results[0].url, 'https://diplomatica.io/es/country/peru/');
  assert.equal(many.results[1].match, 'none');
  assert.equal((await h(new Request('https://diplomatica.io/v1/cia-link'))).status, 400);
  const red = await h(new Request('https://diplomatica.io/the-world-factbook/countries/korea-south/'));
  assert.equal(red.status, 301);
  assert.equal(red.headers.get('location'), '/country/south-korea/');
  const old = await h(new Request('https://diplomatica.io/library/publications/the-world-factbook/fields/2119.html'));
  assert.equal(old.headers.get('location'), '/field/people.population/');
  const lost = await h(new Request('https://diplomatica.io/library/publications/the-world-factbook/geos/nt.html'));
  assert.match(lost.headers.get('location'), /^\/fix-cia-world-factbook-links\/\?url=/);
});
