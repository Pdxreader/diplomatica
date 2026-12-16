// Diplomatica brand tokens: one place for the colors, type and asset files that the
// /brand/ page shows and scripts/media/build-brand-kit.mjs draws. The look comes from
// the X (@DiplomaticaIO) profile, header and post images made in December 2026.
// Change a value here and rerun the build script so the files match the page.

export const BRAND_MODIFIED = '2026-12-16';

// key -> hex, plus the role it plays. Names and uses are translated in src/i18n/brand/.
export const COLORS = [
  { key: 'deepTeal', hex: '#0b4a52', group: 'core' },
  { key: 'night', hex: '#0e1518', group: 'core' },
  { key: 'gold', hex: '#f3d9a4', group: 'core' },
  { key: 'cream', hex: '#f8f6f1', group: 'core' },
  { key: 'signalTeal', hex: '#6cc3c9', group: 'accent' },
  { key: 'mapTeal', hex: '#4fb0b7', group: 'accent' },
  { key: 'depth', hex: '#0c3136', group: 'accent' },
  { key: 'charcoal', hex: '#121417', group: 'web' },
  { key: 'siteTeal', hex: '#0e5a63', group: 'web' },
  { key: 'ink', hex: '#1a1d21', group: 'web' },
];
export const COLOR = Object.fromEntries(COLORS.map((c) => [c.key, c.hex]));

export const hexToRgb = (hex) => {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
// WCAG 2 contrast ratio between two hex colors.
export function contrast(a, b) {
  const lum = (hex) => {
    const [r, g, bl] = hexToRgb(hex).map((v) => {
      const c = v / 255;
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

// The background used on every dark brand graphic (X header, posts, share cards).
export const BRAND_GRADIENT = `radial-gradient(ellipse 80% 90% at 65% 45%, ${COLOR.depth} 0%, #0b2b30 35%, ${COLOR.night} 100%)`;

// The globe mark, on a 24 x 24 grid (the same drawing as the site header and favicon).
export const MARK_PATHS = '<circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2c2.8 3 4.2 6.3 4.2 10S14.8 19 12 22M12 2C9.2 5 7.8 8.3 7.8 12S9.2 19 12 22"/>';

// Files in public/brand/ (made by scripts/media/build-brand-kit.mjs). `kind` picks the
// translated label; `bg` says which background the preview tile uses.
export const BRAND_DIR = '/brand';
export const LOGO_FILES = [
  { id: 'horizontal-light', file: 'diplomatica-logo-horizontal-on-light', bg: 'light', w: 1200, h: 240 },
  { id: 'horizontal-dark', file: 'diplomatica-logo-horizontal-on-dark', bg: 'dark', w: 1200, h: 240 },
  { id: 'mark-teal', file: 'diplomatica-globe-mark-teal', bg: 'light', w: 512, h: 512 },
  { id: 'mark-cream', file: 'diplomatica-globe-mark-cream', bg: 'dark', w: 512, h: 512 },
  { id: 'square-teal', file: 'diplomatica-profile-deep-teal', bg: 'none', w: 1000, h: 1000 },
  { id: 'square-charcoal', file: 'diplomatica-profile-charcoal', bg: 'none', w: 1000, h: 1000 },
];
export const KIT_ZIP = `${BRAND_DIR}/diplomatica-brand-kit.zip`;
export const X_HEADER = { path: `${BRAND_DIR}/diplomatica-x-header-dot-matrix-world-map.jpg`, width: 1500, height: 500 };
export const BRAND_CARD = { path: '/media/cards/brand.jpg', width: 1200, height: 630 };

// Image sizes for social profiles and share images.
export const SOCIAL_SIZES = [
  { key: 'xProfile', size: '400 × 400' },
  { key: 'xHeader', size: '1500 × 500' },
  { key: 'linkedinBanner', size: '1584 × 396' },
  { key: 'post', size: '1600 × 900' },
  { key: 'shareCard', size: '1200 × 630' },
];
