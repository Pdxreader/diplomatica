// The picture on /fix-cia-world-factbook-links/: real old CIA World Factbook links and
// the Diplomatica page each one opens now, worked out by the resolver at build time, with
// how many old codes, field numbers and field names it knows. Diplomatica's own work
// (CC BY 4.0); the link shapes and codes are from the CIA World Factbook (public domain).
import { resolveCiaLink } from './cia-links.js';
import { findFactbookLinks } from './cia-page-links.js';
import { ciaLinkMap, ciaLinkStats } from './cia-link-map.js';

export const CIA_LINKS_IMAGE_PATH = '/media/maps/old-cia-world-factbook-links-and-new-pages.svg';
export const CIA_LINK_EXAMPLES = [
  'https://www.cia.gov/library/publications/the-world-factbook/geos/fr.html',
  'https://www.cia.gov/library/publications/the-world-factbook/fields/2119.html#ja',
  'https://www.cia.gov/library/publications/resources/the-world-factbook/rankorder/211rank.html',
  'https://www.cia.gov/the-world-factbook/countries/korea-south/',
  'https://www.cia.gov/the-world-factbook/field/population/',
];

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const FONT = 'system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif';
const MONO = 'ui-monospace,SFMono-Regular,Menlo,Consolas,monospace';
const W = 1000, ROW = 62, TOP = 92;
const H = TOP + CIA_LINK_EXAMPLES.length * ROW + 70;

export const ciaLinksImage = () => ({
  path: CIA_LINKS_IMAGE_PATH, width: W, height: H,
  name: 'Old CIA World Factbook links and the pages they open now',
  alt: 'Five old CIA World Factbook links, from a 2015 country page to a 2025 field page, each with an arrow to the Diplomatica page that carries the same country, field or ranking today.',
  caption: 'Old CIA World Factbook links and the pages they open now',
  basedOn: ['https://www.cia.gov/the-world-factbook/'],
});

const short = (u) => u.replace(/^https:\/\/www\./, '').replace('library/publications/', '…/').replace('resources/the-world-factbook/', '…/').replace('the-world-factbook/', 'the-world-factbook/');

export function ciaLinksSvg() {
  const M = ciaLinkMap();
  const st = ciaLinkStats();
  const rows = CIA_LINK_EXAMPLES.map((u, i) => {
    const r = resolveCiaLink(u, M);
    const y = TOP + i * ROW;
    return `<g transform="translate(0 ${y})">
<rect class="old" x="24" y="0" width="470" height="44" rx="8"/><text class="url" x="40" y="27">${esc(short(u))}</text>
<path class="arrow" d="M504 22h46m-10-8 10 8-10 8"/>
<rect class="new" x="560" y="0" width="416" height="44" rx="8"/><text class="url n" x="576" y="27">diplomatica.io${esc(r.path)}</text></g>`;
  }).join('\n');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-labelledby="t d">
<title id="t">Old CIA World Factbook links and the pages they open now</title>
<desc id="d">${esc(CIA_LINK_EXAMPLES.map((u) => `${u} opens ${resolveCiaLink(u, M).path}`).join('; '))}.</desc>
<style>
.bg{fill:#fbfaf7}.h{font:700 24px ${FONT};fill:#0b2f33}.s{font:15px ${FONT};fill:#4a5a5c}.old{fill:#f3e3df;stroke:#c97b5a}.new{fill:#dff0ef;stroke:#0e5a63}
.url{font:14px ${MONO};fill:#3b2a24}.n{fill:#0b2f33;font-weight:600}.arrow{fill:none;stroke:#c9a227;stroke-width:3;stroke-linecap:round;stroke-linejoin:round}.f{font:13px ${FONT};fill:#4a5a5c}
@media (prefers-color-scheme:dark){.bg{fill:#121417}.h{fill:#eef3f3}.s,.f{fill:#a9b6b8}.old{fill:#2a1d19;stroke:#c97b5a}.new{fill:#10292b;stroke:#5aa9ae}.url{fill:#f0d9d0}.n{fill:#dff0ef}}
</style>
<rect class="bg" width="${W}" height="${H}"/>
<text class="h" x="24" y="40">Old CIA World Factbook links and the pages they open now</text>
<text class="s" x="24" y="66">Dead cia.gov link (left) and the Diplomatica page for the same country, field or ranking (right)</text>
${rows}
<text class="f" x="24" y="${H - 38}">The resolver knows ${st.places} CIA country codes (GEC), ${st.fieldNumbers} of ${st.fieldNumbersAll} old field numbers and every CIA country and field name used from 2021 to 2026.</text>
<text class="f" x="24" y="${H - 16}">Diplomatica, CC BY 4.0 · Link shapes and codes: CIA World Factbook (public domain) · diplomatica.io/fix-cia-world-factbook-links/</text>
</svg>`;
}

// The second picture on that page: an invented library guide with dead Factbook links, and
// what the page checker finds on it. The guide below is run through the real link finder.
export const CIA_PAGE_CHECK_IMAGE_PATH = '/media/maps/library-guide-dead-cia-world-factbook-links.svg';
const GUIDE = [
  ['Country profiles: Japan', 'https://www.cia.gov/library/publications/the-world-factbook/geos/ja.html'],
  ['Population by country', 'https://www.cia.gov/the-world-factbook/field/population/'],
  ['Kenya: maps and facts', 'https://www.cia.gov/the-world-factbook/countries/kenya/'],
];
const GUIDE_HTML = `<ul>${GUIDE.map(([t, u]) => `<li><a href="${u}">${t}</a></li>`).join('')}</ul>`;
const PW = 1000, PH = 470;

export const ciaPageCheckImage = () => ({
  path: CIA_PAGE_CHECK_IMAGE_PATH, width: PW, height: PH,
  name: 'Checking a library guide for dead CIA World Factbook links',
  alt: 'A library guide page with three dead CIA World Factbook links marked on the left, and on the right the same three links, each with the Diplomatica page and archived copy that replace it.',
  caption: 'Checking a library guide for dead CIA World Factbook links',
  basedOn: ['https://www.cia.gov/the-world-factbook/'],
});

export function ciaPageCheckSvg() {
  const M = ciaLinkMap();
  const found = findFactbookLinks(GUIDE_HTML).links.map((l) => ({ ...l, r: resolveCiaLink(l.url, M) }));
  const left = found.map((l, i) => `<g transform="translate(48 ${196 + i * 66})"><rect class="old" width="324" height="46" rx="8"/><text class="link" x="16" y="29">${esc(l.text)}</text><path class="x" d="M294 16l14 14m0-14-14 14"/></g>`).join('\n');
  const right = found.map((l, i) => `<g transform="translate(476 ${132 + i * 88})"><rect class="new" width="500" height="74" rx="8"/><text class="b" x="16" y="24">${esc(l.text)}</text><text class="url n" x="16" y="44">diplomatica.io${esc(l.r.path)}</text><text class="url" x="16" y="62">+ archived copy, ${esc(l.r.archive.match(/web\/(\d{4})/)[1])}</text></g>`).join('\n');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${PW} ${PH}" width="${PW}" height="${PH}" role="img" aria-labelledby="t d">
<title id="t">Checking a library guide for dead CIA World Factbook links</title>
<desc id="d">${esc(found.map((l) => `"${l.text}" (${l.url}) is replaced by ${l.r.path}`).join('; '))}.</desc>
<style>
.bg{fill:#fbfaf7}.h{font:700 24px ${FONT};fill:#0b2f33}.s,.f{font:15px ${FONT};fill:#4a5a5c}.f{font-size:13px}.pg{fill:#fff;stroke:#c8d2d2}.bar{fill:#e6ecec}.dot{fill:#c8d2d2}.b{font:600 15px ${FONT};fill:#0b2f33}
.old{fill:#f3e3df;stroke:#c97b5a}.new{fill:#dff0ef;stroke:#0e5a63}.link{font:15px ${FONT};fill:#3b2a24;text-decoration:underline}.x{fill:none;stroke:#b4552f;stroke-width:3;stroke-linecap:round}
.url{font:13px ${MONO};fill:#3d5557}.n{fill:#0b2f33;font-weight:600}.arrow{fill:none;stroke:#c9a227;stroke-width:4;stroke-linecap:round;stroke-linejoin:round}
@media (prefers-color-scheme:dark){.bg{fill:#121417}.h,.b{fill:#eef3f3}.s,.f{fill:#a9b6b8}.pg{fill:#1a1e22;stroke:#39444a}.bar{fill:#262d32}.dot{fill:#4a575d}.old{fill:#2a1d19}.new{fill:#10292b;stroke:#5aa9ae}.link{fill:#f0d9d0}.url{fill:#b9cccd}.n{fill:#dff0ef}}
</style>
<rect class="bg" width="${PW}" height="${PH}"/>
<text class="h" x="24" y="40">Checking a library guide for dead CIA World Factbook links</text>
<text class="s" x="24" y="66">Enter the page address (left). Each dead link comes back with its working page and archived copy (right).</text>
<rect class="pg" x="24" y="92" width="372" height="318" rx="10"/><path class="bar" d="M24 102a10 10 0 0 1 10-10h352a10 10 0 0 1 10 10v22H24z"/><circle class="dot" cx="42" cy="108" r="5"/><circle class="dot" cx="58" cy="108" r="5"/><circle class="dot" cx="74" cy="108" r="5"/><text class="url" x="96" y="113">guides.example.edu/countries</text>
<text class="b" x="48" y="156">Country research guide</text><rect class="bar" x="48" y="170" width="250" height="8" rx="4"/>
${left}
<path class="arrow" d="M412 250h44m-14-12 14 12-14 12"/>
<text class="b" x="476" y="114">Dead Factbook links on this page: ${found.length}</text>
${right}
<text class="f" x="24" y="${PH - 18}">Invented library guide, real results · Diplomatica, CC BY 4.0 · diplomatica.io/fix-cia-world-factbook-links/</text>
</svg>`;
}
