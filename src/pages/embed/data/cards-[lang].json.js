// Data for the country fact card widget (/embed/country/), one file per language:
// each place's card facts with period, source and license. Built with the site, so the
// widgets on other sites show new figures after each deploy.
import { cardData, WIDGET_LANGS } from '../../../lib/widgets.js';

export function getStaticPaths() {
  return WIDGET_LANGS.map((lang) => ({ params: { lang } }));
}

export function GET({ params }) {
  return new Response(JSON.stringify(cardData(params.lang)), { headers: { 'Content-Type': 'application/json; charset=utf-8' } });
}
