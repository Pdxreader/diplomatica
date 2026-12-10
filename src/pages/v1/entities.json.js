import { getEntities, entitySummary, SITE } from '../../lib/data.js';
import { translatedLangs } from '../../i18n/strings/index.js';
import { placeName } from '../../i18n/names.js';

// Each entry carries its name in every site language ("names"), so agents can look a
// country up by its Japanese or Arabic name (the MCP server's search does).
export function GET() {
  const data = getEntities().map((e) => ({ ...entitySummary(e), names: Object.fromEntries(translatedLangs().map((l) => [l, placeName(e, l)])) }));
  return new Response(JSON.stringify({ count: data.length, docs: `${SITE}/data/`, data }));
}
