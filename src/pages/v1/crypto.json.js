// GET /v1/crypto.json: the coins we cover and our plain-language guides (CC BY 4.0).
// Market data (prices, market caps) is shown on the web pages only: CoinGecko's API
// terms do not allow us to redistribute it.
import { SITE } from '../../lib/data.js';
import { getCoins, getCoinCatalog } from '../../lib/finance.js';

export function GET() {
  const cat = getCoinCatalog();
  const body = {
    about: 'Plain-language guides to major cryptocurrencies, written by Diplomatica (CC BY 4.0). Prices are on each page (powered by CoinGecko) but are not part of this API.',
    license: { id: 'cc-by-4.0', name: 'Creative Commons Attribution 4.0', url: 'https://creativecommons.org/licenses/by/4.0/' },
    reviewed: cat.reviewed,
    coins: getCoins().map((c) => ({ id: c.id, symbol: c.symbol, name: c.name, type: c.kind, launched: c.launched, consensus: c.consensus, created_by: c.created_by, supply_cap: c.supply_cap ?? null, pegged_to: c.pegged_to ?? null, about: c.about, url: `${SITE}/crypto/${c.slug}/` })),
    excluded: cat.excluded,
  };
  return new Response(JSON.stringify(body, null, 1), { headers: { 'Content-Type': 'application/json; charset=utf-8' } });
}
