import { worldAlertFeed } from '../../../../lib/advisory-alert-data.js';
import { translatedLangs } from '../../../../i18n/strings/index.js';
export const getStaticPaths = () => translatedLangs().map((lang) => ({ params: { lang } }));
export const GET = ({ params }) => worldAlertFeed(params.lang, 'json');
