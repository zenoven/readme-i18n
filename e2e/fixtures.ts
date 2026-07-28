import { chromium, test as base, type BrowserContext } from '@playwright/test';
import path from 'node:path';

const extensionPath = path.resolve('.output/chrome-mv3');

export const test = base.extend<{
  browserLocale: string;
  context: BrowserContext;
  extensionId: string;
}>({
  browserLocale: ['zh-CN', { option: true }],
  context: async ({ browserLocale }, use, testInfo) => {
    const context = await chromium.launchPersistentContext('', {
      channel: 'chromium',
      headless: testInfo.project.use.headless ?? true,
      locale: browserLocale,
      args: [
        `--lang=${browserLocale}`,
        `--disable-extensions-except=${extensionPath}`,
        `--load-extension=${extensionPath}`,
      ],
    });

    await use(context);
    await context.close();
  },
  extensionId: async ({ context }, use) => {
    let [serviceWorker] = context.serviceWorkers();
    if (!serviceWorker) {
      serviceWorker = await context.waitForEvent('serviceworker');
    }

    const extensionId = serviceWorker.url().split('/')[2];
    if (!extensionId) throw new Error('Unable to determine extension ID');
    await use(extensionId);
  },
});

export const expect = test.expect;
