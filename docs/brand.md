# Brand

The brand guide lives on the site at `/brand/` (and `/{lang}/brand/`). This note is for
whoever changes it.

- Tokens (colors, logo files, sizes): `src/lib/brand.js`. The page and the build script
  both read them, so change a color there, then rebuild the files.
- Files: `node scripts/media/build-brand-kit.mjs` draws the logo SVGs and PNGs in
  `public/brand/`, the share card `public/media/cards/brand.jpg`, copies the X header from
  `scripts/media/brand-src/` and zips the kit. Needs Playwright, the Inter and JetBrains
  Mono fonts and `zip`.
- Wordmark and web fonts: `python3 scripts/media/brand-fonts.py` outlines "Diplomatica"
  in Inter Display SemiBold (`data/brand-wordmark.json`) and subsets the fonts for the
  type specimens to `public/fonts/` (SIL OFL, license in `public/fonts/OFL.txt`). Only
  the brand page loads them; the rest of the site keeps system fonts.
- Style of brand graphics (social posts, cards): night to deep teal gradient, dot-matrix
  world map from `data/world-map.json`, Inter Display headline with one gold phrase,
  JetBrains Mono kicker and source line, cream logo bottom left and diplomatica.io
  bottom right. On the X header keep text above about y=300 (the avatar covers the
  lower left).
- Text: `src/i18n/brand/{lang}.js`, nine languages (see `docs/translations.md`).

## Site use (Jed picked these on 2026-12-16)

- Header wordmark: Inter Display SemiBold (`@font-face` in `src/styles/global.css`, preloaded
  in `Base.astro`). Headings and body stay as before.
- Icons: `public/favicon.svg`, `icon-512.png` and `apple-touch-icon.png` are drawn by the brand
  kit script (cream globe on deep teal).
- Share cards: every card script uses `scripts/media/card-theme.mjs` (gradient, kicker,
  Inter Display title, source line, logo). Country and compare maps are the locator maps
  recolored, with the country in gold. Chart cards screenshot the dark embed. The default
  `public/og.png` is the `og` job in `build-section-cards.mjs`.
