import { VitePWA } from 'vite-plugin-pwa';
import { defineConfig } from 'vitest/config';
import packageJson from './package.json' with { type: 'json' };
import { S } from './src/content/strings/zh.ts';
import { recordedPlaces } from './tests/helpers/server.ts';

const NIGHT = '#14161a';
const EVERY_FLOOR = 'tests/unit/**/everyFloor.*.test.ts';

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
  test: {
    // Several floors are planned and furnished in one test, and a busy machine takes its time.
    testTimeout: 20_000,
    // Planning every floor of every landmark keeps all cores busy, so it waits for the tests that have a time to keep.
    projects: [
      { extends: true, test: { name: 'quick', include: ['tests/unit/**/*.test.ts', 'tests/guards/**/*.test.ts'], exclude: [EVERY_FLOOR], sequence: { groupOrder: 0 } } },
      { extends: true, test: { name: 'floors', include: [EVERY_FLOOR], sequence: { groupOrder: 1 } } },
    ],
  },
});
