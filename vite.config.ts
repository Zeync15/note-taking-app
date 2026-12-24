import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';
import path from 'path';

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      // a new version waits until src/lib/update.ts lets it in (once nothing is left to save), then the app reloads
      registerType: 'prompt',
      includeAssets: ['favicon.svg', 'apple-touch-icon.png', 'assets/**/*'],
      manifest: {
        name: 'Ze Yen Notebook',
        short_name: 'Notebook',
        description: 'Daily journal and weekly to do',
        display: 'standalone',
        orientation: 'any',
        background_color: '#ECE9E3',
        theme_color: '#ECE9E3',
        start_url: '/',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,jpg,woff2}'],
        navigateFallback: '/index.html',
        runtimeCaching: [
          {
            urlPattern: /^https:\/\/fonts\.(googleapis|gstatic)\.com\/.*/,
            handler: 'CacheFirst',
            options: { cacheName: 'google-fonts', expiration: { maxEntries: 20, maxAgeSeconds: 60 * 60 * 24 * 365 } },
          },
          {
            // Recipes' photos come straight from Unsplash. A copy of each one fetched is kept, so a recipe's photo
            // still shows with no internet (the app fetches them all once while online: RecipeStore.keepPhotos).
            urlPattern: /^https:\/\/images\.unsplash\.com\/.*/,
            handler: 'CacheFirst',
            options: { cacheName: 'recipe-photos', cacheableResponse: { statuses: [200] }, expiration: { maxEntries: 1500, maxAgeSeconds: 60 * 60 * 24 * 365 } },
          },
        ],
      },
    }),
  ],
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, './src'),
    },
  },
  server: {
    host: true,
    port: 5173,
    strictPort: true, // Supabase only redirects back to this exact port after sign-in
  },
});
