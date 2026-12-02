import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://diplomatica.io',
  trailingSlash: 'always',
  build: { format: 'directory' },
});
