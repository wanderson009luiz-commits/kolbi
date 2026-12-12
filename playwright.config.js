import { defineConfig } from '@playwright/test';

// A tela é uma aproximação do A54 deitado; o tamanho real aparece no painel.
export default defineConfig({
  testDir: 'tests/e2e',
  use: {
    baseURL: 'http://localhost:4173',
    testIdAttribute: 'data-teste',
    viewport: { width: 891, height: 411 },
    deviceScaleFactor: 2.625,
    isMobile: true,
    hasTouch: true,
    permissions: ['microphone'],
    launchOptions: { args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] },
  },
  webServer: { command: 'npx http-server -p 4173 -c-1 .', url: 'http://localhost:4173', reuseExistingServer: true },
  projects: [{ name: 'chromium', use: { browserName: 'chromium' } }],
});
