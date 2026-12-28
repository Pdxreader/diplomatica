// The /pricing/ page image: the three planned API plans side by side (paid ones marked Coming soon), drawn at build time from
// src/lib/plans.js so it changes when the plans do. Diplomatica's own work, CC BY 4.0.
import { PLANS } from './plans.js';

export const PRICING_IMAGE_PATH = '/media/pricing/diplomatica-api-plans-free-builder-business.svg';
export const pricingImage = () => ({ path: PRICING_IMAGE_PATH, width: 1000, height: 560, name: 'Diplomatica API plans: Free, Builder and Business' });

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const FONT = 'system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif';
const fmt = (n) => n.toLocaleString('en-US');

export function pricingSvg() {
  const cols = [
    { p: PLANS.free, lines: ['Open, no key, no cap', 'Core Factbook JSON, time, food', 'MCP core tools, Parquet', 'Holidays: current year', 'Advisories: US and UK, latest', 'Change feeds: RSS and JSON'] },
    { p: PLANS.builder, lines: [`API key, ${fmt(PLANS.builder.monthly_requests)} requests/month`, 'Everything in Free', 'Business-day math (incl. 调休)', 'Holidays: five years back + future', 'Advisories: all govts + history', 'Change log API, commercial use'] },
    { p: PLANS.business, lines: [`API key, ${fmt(PLANS.business.monthly_requests)} requests/month`, 'Everything in Builder', 'Complete holiday archive', 'Full change log archive', 'Offline caching rights', 'Priority support'] },
  ];
  const W = 300, G = 25, X0 = 37;
  const box = (c, i) => {
    const x = X0 + i * (W + G), hi = c.p.id === 'builder';
    const price = c.p.price.monthly ? `$${c.p.price.monthly}` : '$0';
    const per = c.p.price.monthly ? `/ month · $${c.p.price.yearly} / year` : '/ month';
    return `<g transform="translate(${x},70)">
<rect class="${hi ? 'card hi' : 'card'}" width="${W}" height="410" rx="14"/>
<text class="name" x="24" y="44">${esc(c.p.name)}</text>${c.p.price.monthly ? `<rect class="soonbg" x="${W - 132}" y="22" width="108" height="28" rx="14"/><text class="soon" x="${W - 78}" y="41" text-anchor="middle">COMING SOON</text>` : ''}
<text class="price" x="24" y="100">${price}</text><text class="per" x="${24 + price.length * 27 + 10}" y="100">${esc(per)}</text>
<line class="rule" x1="24" y1="124" x2="${W - 24}" y2="124"/>
${c.lines.map((l, j) => `<text class="li" x="24" y="${162 + j * 40}">${j ? '✓ ' : ''}${esc(l)}</text>`).join('\n')}
</g>`;
  };
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 560" width="1000" height="560" role="img" aria-labelledby="t d">
<title id="t">Diplomatica API plans: Free, Builder and Business</title>
<desc id="d">${esc(`Free costs $0 with no key. Builder costs $${PLANS.builder.price.monthly} a month with ${fmt(PLANS.builder.monthly_requests)} requests. Business costs $${PLANS.business.price.monthly} a month with ${fmt(PLANS.business.monthly_requests)} requests. Builder and Business are coming soon; until then everything is free. Upstream credit is kept on every plan.`)}</desc>
<style>.bg{fill:#f8f6f1}.card{fill:#fff;stroke:#d9d4c7}.hi{stroke:#0e5a63;stroke-width:2.5}.name{font:700 26px ${FONT};fill:#0e5a63}.price{font:800 44px ${FONT};fill:#1a1d21}.per{font:400 15px ${FONT};fill:#6f747c}.li{font:400 16px ${FONT};fill:#33373d}.rule{stroke:#e3ded1}.h{font:700 22px ${FONT};fill:#1a1d21}.cr{font:400 12px ${FONT};fill:#6f747c}.soonbg{fill:#2b858c}.soon{font:700 11px ${FONT};fill:#fff;letter-spacing:.06em}
@media (prefers-color-scheme:dark){.bg{fill:#121417}.card{fill:#1a1d21;stroke:#33373d}.hi{stroke:#6cc3c9}.name{fill:#6cc3c9}.price{fill:#ecebe6}.li{fill:#d6d4cd}.rule{stroke:#33373d}.h{fill:#ecebe6}.cr{fill:#8e9399}}</style>
<rect class="bg" width="1000" height="560"/>
<text class="h" x="${X0}" y="44">Diplomatica Factbook API plans (USD) · paid plans coming soon</text>
${cols.map(box).join('\n')}
<text class="cr" x="${X0}" y="530">Upstream credit (World Bank, Wikidata, governments) is kept on every plan. diplomatica.io/pricing · Diplomatica, CC BY 4.0</text>
</svg>`;
}
