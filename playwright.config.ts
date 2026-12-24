import { defineConfig } from '@playwright/test';

const PORT = 4317;

export default defineConfig({
  testDir: 'tests/pictures',
  fullyParallel: true,
  workers: '100%',
  forbidOnly: true,
  reporter: 'list',
  snapshotPathTemplate: '{testDir}/kept/{arg}{ext}',
  expect: {
    // The game is dark, and the default threshold calls dark blue and black the same.
    toHaveScreenshot: { maxDiffPixels: 100, threshold: 0.05 },
    timeout: 15_000,
  },
  use: {
    baseURL: `http://localhost:${PORT}`,
    viewport: { width: 1194, height: 834 },
    deviceScaleFactor: 1,
    hasTouch: true,
    contextOptions: { reducedMotion: 'reduce' },
  },
  webServer: {
    command: `npx vite preview --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: false,
  },
});
