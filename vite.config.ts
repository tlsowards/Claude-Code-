import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

// BASE_PATH lets the app be served from a sub-folder of sowardsconsulting.com,
// for example "/app/". Default is the site root.
const base = process.env.BASE_PATH ?? '/';

export default defineConfig({
  base,
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icons/*.png', 'podcast/feed.xml'],
      manifest: {
        name: 'Sowards Consulting Training',
        short_name: 'Sowards',
        description:
          'Weekly use of force briefs, the Use of Force Case Law Update podcast, STC-certified training, and resources for trainers.',
        theme_color: '#1B2A4E',
        background_color: '#1B2A4E',
        display: 'standalone',
        start_url: base,
        scope: base,
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: 'icons/icon-1024.png', sizes: '1024x1024', type: 'image/png', purpose: 'any' },
          { src: 'icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,xml,woff2}'],
        // The app bundle carries the briefs and passed Workbox's 2 MiB precache default with week 52;
        // keep precaching it so the app still opens offline.
        maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
        // Large images are fetched on demand, not precached on install.
        globIgnores: ['**/podcast/cover.png', '**/icons/icon-1024.png'],
        navigateFallback: `${base}index.html`,
        runtimeCaching: [
          {
            urlPattern: /^https:\/\/fonts\.(googleapis|gstatic)\.com\/.*/i,
            handler: 'CacheFirst',
            options: { cacheName: 'google-fonts', expiration: { maxEntries: 20, maxAgeSeconds: 60 * 60 * 24 * 365 } },
          },
          {
            urlPattern: ({ request }) => request.destination === 'audio',
            handler: 'NetworkOnly',
          },
        ],
      },
    }),
  ],
});
