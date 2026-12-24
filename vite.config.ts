import { VitePWA } from 'vite-plugin-pwa';
import { defineConfig } from 'vitest/config';
import packageJson from './package.json' with { type: 'json' };
import { S } from './src/content/strings/zh.ts';
import { recordedPlaces } from './tests/helpers/server.ts';

const NIGHT = '#14161a';

export default defineConfig({
  define: { __APP_VERSION__: JSON.stringify(packageJson.version) },
  // three.js alone is over the default limit, and everything is kept on the device anyway.
  build: { target: 'es2023', chunkSizeWarningLimit: 1500 },
  plugins: [
    recordedPlaces(),
    VitePWA({
      // A new version waits until the game is next started. It never changes the game mid-play.
      registerType: 'prompt',
      includeManifestIcons: false,
      injectRegister: 'script-defer',
      // No `runtimeCaching`: only the game's own files are kept. Map and search answers must never be.
      workbox: { globPatterns: ['**/*.{js,css,html,png,svg,ico,json,woff2}'], maximumFileSizeToCacheInBytes: 20_000_000 },
      manifest: {
        name: S.title,
        short_name: S.title,
        lang: 'zh-CN',
        display: 'standalone',
        orientation: 'any',
        background_color: NIGHT,
        theme_color: NIGHT,
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
  test: { include: ['tests/unit/**/*.test.ts', 'tests/guards/**/*.test.ts'] },
});
