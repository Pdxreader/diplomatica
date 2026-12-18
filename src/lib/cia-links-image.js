// The picture on /fix-cia-world-factbook-links/: real old CIA World Factbook links and
// the Diplomatica page each one opens now, worked out by the resolver at build time, with
// how many old codes, field numbers and field names it knows. Diplomatica's own work
// (CC BY 4.0); the link shapes and codes are from the CIA World Factbook (public domain).
import { resolveCiaLink } from './cia-links.js';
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
