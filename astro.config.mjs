// @ts-check
import { defineConfig } from 'astro/config';
import mdx from '@astrojs/mdx';
import react from '@astrojs/react';
import { luztech } from '@luztech-development/ui-build/astro';
import site from './site.config.mjs';
import tailwindcss from '@tailwindcss/vite';
import { vitePluginEditframe } from '@editframe/vite-plugin';

// https://astro.build/config
export default defineConfig({
  server: {
    port: 3000
  },
  site: site.origin,
  output: 'static',
  trailingSlash: 'ignore',
  i18n: {
    defaultLocale: site.i18n.defaultLocale.toLowerCase(),
    locales: site.i18n.locales.map(locale => locale.toLowerCase()),
    routing: {
      prefixDefaultLocale: site.i18n.prefixDefaultLocale ?? true,
      redirectToDefaultLocale: false
    }
  },
  integrations: [react(), mdx(), luztech(site)],
  vite: {
    build: {
      chunkSizeWarningLimit: 550
    },
    plugins: [
      tailwindcss(),
      vitePluginEditframe({
        projectRoot: './src'
      })
    ],
    resolve: {
      dedupe: ['react', 'react-dom'],
      alias: {
        '@': new URL('./src', import.meta.url).pathname
      }
    }
  }
});
