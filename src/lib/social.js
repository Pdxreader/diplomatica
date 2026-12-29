// Diplomatica's social media profiles, shown as icons in the site footer and listed in
// the Organization's sameAs (src/lib/seo.js). A profile with url: null is not live yet:
// its icon shows dimmed and is not a link. To switch one on, set its url here.
export const SOCIAL = [
  { key: 'x', name: 'X', handle: '@DiplomaticaIO', url: 'https://x.com/DiplomaticaIO' },
  { key: 'facebook', name: 'Facebook', url: 'https://www.facebook.com/profile.php?id=61598177313930' },
  { key: 'instagram', name: 'Instagram', url: null },
  { key: 'linkedin', name: 'LinkedIn', url: null },
];
export const SOCIAL_URLS = SOCIAL.filter((s) => s.url).map((s) => s.url);

// 24 x 24 icons, drawn for this site (simple shapes, filled with currentColor).
export const SOCIAL_ICONS = {
  x: '<path d="M4 3.5h4.6l4.1 5.6 4.9-5.6h2.2l-6.1 7 6.8 9.5h-4.6l-4.4-6.1-5.4 6.1H3.9l6.6-7.5z" />',
  facebook: '<path d="M13.6 21v-7.6h2.6l.4-3h-3V8.5c0-.9.3-1.5 1.5-1.5h1.6V4.3c-.3 0-1.2-.1-2.3-.1-2.3 0-3.9 1.4-3.9 4v2.2H8v3h2.5V21z" />',
  instagram: '<path fill-rule="evenodd" d="M8 3h8a5 5 0 0 1 5 5v8a5 5 0 0 1-5 5H8a5 5 0 0 1-5-5V8a5 5 0 0 1 5-5zm0 2a3 3 0 0 0-3 3v8a3 3 0 0 0 3 3h8a3 3 0 0 0 3-3V8a3 3 0 0 0-3-3zm4 3.2a3.8 3.8 0 1 1 0 7.6 3.8 3.8 0 0 1 0-7.6zm0 2a1.8 1.8 0 1 0 0 3.6 1.8 1.8 0 0 0 0-3.6zM17 5.9a1.1 1.1 0 1 1 0 2.2 1.1 1.1 0 0 1 0-2.2z" />',
  linkedin: '<path d="M5 3.5a2 2 0 1 1 0 4 2 2 0 0 1 0-4zM3.3 9h3.4v11.5H3.3zM9 9h3.3v1.6c.5-.9 1.7-1.9 3.5-1.9 3.6 0 4.2 2.3 4.2 5.3v6.5h-3.4v-5.8c0-1.4 0-3.1-1.9-3.1s-2.2 1.5-2.2 3v5.9H9z" />',
};
