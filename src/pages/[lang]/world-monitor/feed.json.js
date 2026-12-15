import { jsonFeed } from '../../../lib/monitor-feeds.js';
import { translatedLangs } from '../../../i18n/strings/index.js';
export const getStaticPaths = () => translatedLangs().map((lang) => ({ params: { lang } }));
export const GET = ({ params }) => jsonFeed(params.lang);
