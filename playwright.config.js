import { defineConfig } from '@playwright/test';

// A tela é uma aproximação do A54 deitado; o tamanho real aparece no painel.
export default defineConfig({
  testDir: 'tests/e2e',
  use: {
    baseURL: 'http://127.0.0.1:4173',
    testIdAttribute: 'data-teste',
    viewport: { width: 891, height: 411 },
    deviceScaleFactor: 2.625,
    isMobile: true,
    hasTouch: true,
    permissions: ['microphone'],
    launchOptions: { args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] },
  },
  // Só neste PC: o servidor serve a pasta inteira, e docs/ tem dados pessoais.
  webServer: { command: 'npx http-server -a 127.0.0.1 -p 4173 -c-1 .', url: 'http://127.0.0.1:4173', reuseExistingServer: true },
  projects: [{ name: 'chromium', use: { browserName: 'chromium' } }],
});
