// Search and agent metadata shared by every page: site settings, schema.org
// building blocks, and the most common period among a set of observations.

import { SITE, getSources, getLicenses, currentValues } from './data.js';
import { SOCIAL_URLS } from './social.js';

// Google Analytics 4 measurement ID. Empty disables the tag.
export const GA_ID = 'G-56CD4602SP';
// IndexNow key (Bing, Yandex, Seznam, Naver). The same value is served at /{key}.txt.
export const INDEXNOW_KEY = 'e1cdbb7ea9e76ebbb6beec10707cc1dd';

export const BUILD_DATE = new Date().toISOString().slice(0, 10);

// The date the country page layout last changed in a way readers would notice.
// Bump it with any change to the questions, sections or wording of country pages.
export const COUNTRY_TEMPLATE_DATE = '2026-12-13';

// When a country page last changed: its newest fact check or the layout date,
// whichever is later. Shown on the page, in JSON-LD and as the sitemap lastmod.
export function countryUpdated(entityId) {
  let d = COUNTRY_TEMPLATE_DATE;
  for (const o of currentValues(entityId).values()) if (o.retrieved_at && o.retrieved_at > d) d = o.retrieved_at;
  return d.slice(0, 10);
}

// Public contact address, shown on Contact, Privacy, Terms, Corrections and in JSON-LD.
// Empty hides every mention and the pages say an address is coming soon.
export const CONTACT_EMAIL = 'hello@diplomatica.io';

// When the policy pages (privacy, terms, accessibility, corrections) last changed.
// Bump it with any change to their wording; it is shown on each page.
export const POLICY_DATE = '2026-12-03';

// Who runs Diplomatica, shown on /about/, in /llms.txt and the translated llms.txt files,
// and as the Organization's founder in every page's JSON-LD. The founder asked to be named for now
// (2026-12-13). When the company exists, set COMPANY to its legal name and the About page
// and llms.txt say the company runs the site, with the founder still credited.
export const FOUNDER = {
  name: 'Jedidiah Duffield',
  jobTitle: 'Founder',
  bio: 'passionate about global data and about the people and the world we live in',
};
export const COMPANY = '';

export const FOUNDER_PERSON = {
  '@type': 'Person',
  '@id': `${SITE}/about/#founder`,
  name: FOUNDER.name,
  jobTitle: FOUNDER.jobTitle,
  url: `${SITE}/about/#who-runs-diplomatica`,
};

export const ORG = {
  '@type': 'Organization',
  '@id': `${SITE}/#org`,
  name: 'Diplomatica',
  url: `${SITE}/`,
  logo: `${SITE}/favicon.svg`,
  description: 'Diplomatica publishes the Diplomatica Factbook: clear, cited facts about every country, for people and AI agents.',
  foundingDate: '2026',
  founder: FOUNDER_PERSON,
  ...(COMPANY ? { legalName: COMPANY } : {}),
  publishingPrinciples: `${SITE}/methodology/`,
  ...(SOCIAL_URLS.length ? { sameAs: SOCIAL_URLS } : {}),
  ...(CONTACT_EMAIL ? { email: CONTACT_EMAIL, contactPoint: { '@type': 'ContactPoint', contactType: 'customer support', email: CONTACT_EMAIL, url: `${SITE}/contact/`, availableLanguage: 'en' } } : {}),
};

// A schema.org WebPage node for the site's standard pages (AboutPage, ContactPage, ...).
export function webPage(type, path, name, description, modified = POLICY_DATE) {
  return {
    '@type': type,
    '@id': `${SITE}${path}#page`,
    url: `${SITE}${path}`,
    name,
    description,
    isPartOf: { '@id': `${SITE}/#website` },
    publisher: { '@id': `${SITE}/#org` },
    inLanguage: 'en',
    dateModified: modified,
  };
}

export const WEBSITE = {
  '@type': 'WebSite',
  '@id': `${SITE}/#website`,
  name: 'Diplomatica Factbook',
  alternateName: ['Diplomatica', 'World Factbook successor'],
  url: `${SITE}/`,
  description: 'Clear, cited facts about every country, for people and AI agents. Successor to the CIA World Factbook.',
  publisher: { '@id': `${SITE}/#org` },
  inLanguage: 'en',
  // Site search (/search/?q=...), for search engines and agents that open it directly.
  potentialAction: {
    '@type': 'SearchAction',
    target: { '@type': 'EntryPoint', urlTemplate: `${SITE}/search/?q={search_term_string}` },
    'query-input': 'required name=search_term_string',
  },
};

export function breadcrumbs(items) {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: items.map(([name, path], i) => ({
      '@type': 'ListItem', position: i + 1, name, item: `${SITE}${path}`,
    })),
  };
}

// Licenses as schema.org URLs, so Google Dataset Search can read them.
const LICENSE_URL = {
  'public-domain-us-gov': 'https://www.usa.gov/government-works',
  'cc0-1.0': 'https://creativecommons.org/publicdomain/zero/1.0/',
  'cc-by-4.0': 'https://creativecommons.org/licenses/by/4.0/',
};
// An image Diplomatica made itself (share cards, finance cards and maps) as a schema.org
// ImageObject with the full licence metadata Google's image report expects: creator,
// creditText, copyrightNotice, license and acquireLicensePage.
export function ownImageObject({ path, width, height, alt }) {
  return {
    '@type': 'ImageObject',
    contentUrl: `${SITE}${path}`,
    ...(width ? { width } : {}), ...(height ? { height } : {}),
    caption: alt,
    creator: { '@type': 'Organization', name: 'Diplomatica', url: `${SITE}/` },
    creditText: 'Diplomatica',
    copyrightNotice: 'Diplomatica',
    license: 'https://creativecommons.org/licenses/by/4.0/',
    acquireLicensePage: `${SITE}/sources/#images`,
  };
}

export const licenseUrl = (id) => LICENSE_URL[id] ?? getLicenses().get(id)?.url ?? undefined;

// A schema.org Dataset for Google Dataset Search and AI indexers.
export function dataset({ path, name, description, keywords = [], sourceIds = [], distribution = [], temporal, spatial, variables = [], modified }) {
  const sources = [...new Set(sourceIds)].map((id) => getSources().get(id)).filter(Boolean);
  const lic = [...new Set(sources.map((s) => s.license_id))];
  return {
    '@type': 'Dataset',
    '@id': `${SITE}${path}#dataset`,
    name,
    description: description.length >= 50 ? description : `${description} Each value carries its source, license and period.`,
    url: `${SITE}${path}`,
    keywords,
    isAccessibleForFree: true,
    // Most rows are public domain; derived values are CC0. Both allow any use.
    license: licenseUrl(lic.includes('public-domain-us-gov') ? 'public-domain-us-gov' : lic[0] ?? 'cc0-1.0'),
    // Spelled out, not only an @id, so Dataset Search sees the creator's type and name.
    creator: { '@type': 'Organization', '@id': ORG['@id'], name: ORG.name, url: ORG.url },
    publisher: { '@id': `${SITE}/#org` },
    includedInDataCatalog: { '@type': 'DataCatalog', name: 'Diplomatica Factbook', url: `${SITE}/data/` },
    isBasedOn: sources.map((s) => ({ '@type': 'CreativeWork', name: `${s.publisher}, ${s.dataset}`, url: s.url })),
    dateModified: modified ?? BUILD_DATE,
    ...(temporal ? { temporalCoverage: temporal } : {}),
    ...(spatial ? { spatialCoverage: spatial } : {}),
    ...(variables.length ? { variableMeasured: variables } : {}),
    distribution: distribution.map(([format, p]) => ({ '@type': 'DataDownload', encodingFormat: format, contentUrl: `${SITE}${p}` })),
  };
}

// A meta description of about 160 characters at most: the first sentence always,
// then each later sentence that still fits.
export function fitDescription(sentences, max = 160) {
  let out = '';
  for (const s of sentences.filter(Boolean)) {
    const next = out ? `${out} ${s}` : s;
    if (!out || next.length <= max) out = next;
  }
  return out.length > max ? `${out.slice(0, max - 1).replace(/\s\S*$/, '')}…` : out;
}

// Most common year among observations, used in titles ("... (2025)").
export function commonYear(obsList) {
  const n = new Map();
  for (const o of obsList) {
    const y = String(o?.period ?? '').match(/(19|20)\d\d/g)?.pop();
    if (y) n.set(y, (n.get(y) ?? 0) + 1);
  }
  return [...n].sort((a, b) => b[1] - a[1] || b[0].localeCompare(a[0]))[0]?.[0] ?? null;
}

// Years spanned by observations, as an ISO 8601 interval for temporalCoverage.
export function yearSpan(obsList) {
  const ys = obsList.flatMap((o) => String(o?.period ?? '').match(/(19|20)\d\d/g) ?? []).map(Number).filter((y) => y <= 2026);
  if (!ys.length) return undefined;
  const a = Math.min(...ys), b = Math.max(...ys);
  return a === b ? String(a) : `${a}/${b}`;
}
