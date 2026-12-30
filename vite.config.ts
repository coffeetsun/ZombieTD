import { VitePWA } from 'vite-plugin-pwa';
import { defineConfig } from 'vitest/config';
import packageJson from './package.json' with { type: 'json' };
import { S } from './src/content/strings/zh.ts';
import { portraitPacks } from './scripts/portraits/pack.ts';
import { recordedPlaces } from './tests/helpers/server.ts';

const NIGHT = '#14161a';
const SIM = 'tests/unit/sim/**/*.test.ts';
const EVERY_FLOOR = 'tests/unit/**/everyFloor.*.test.ts';

export default defineConfig({
  define: { __APP_VERSION__: JSON.stringify(packageJson.version) },
  // three.js alone is over the default limit, and everything is kept on the device anyway.
  build: { target: 'es2023', chunkSizeWarningLimit: 1500 },
  plugins: [
    recordedPlaces(),
    portraitPacks(),
    VitePWA({
      // A new version waits until the game is next started. It never changes the game mid-play.
      registerType: 'prompt',
      includeManifestIcons: false,
      injectRegister: 'script-defer',
      // No `runtimeCaching`: only the game's own files are kept. Map and search answers must never be.
      workbox: { globPatterns: ['**/*.{js,css,html,png,svg,ico,json,woff2,webp,pack}'], maximumFileSizeToCacheInBytes: 20_000_000 },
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
    // One processor is left free otherwise, and the process that waits for the others needs next to nothing.
    maxWorkers: '100%',
    // The rules are pure: their tests share the landmarks that a worker has made (`tests/helpers/city.ts`) from file to file.
    // Planning every floor of every landmark keeps all cores busy, so it waits for the tests that have a time to keep.
    projects: [
      { extends: true, test: { name: 'quick', include: ['tests/unit/**/*.test.ts', 'tests/guards/**/*.test.ts'], exclude: [SIM], sequence: { groupOrder: 0 } } },
      { extends: true, test: { name: 'sim', include: [SIM], exclude: [EVERY_FLOOR], isolate: false, sequence: { groupOrder: 1 } } },
      { extends: true, test: { name: 'floors', include: [EVERY_FLOOR], isolate: false, sequence: { groupOrder: 2 } } },
    ],
  },
});
