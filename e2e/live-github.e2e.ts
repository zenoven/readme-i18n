import { chromium } from '@playwright/test';
import { expect, test } from './fixtures';

const liveRepositoryUrl = 'https://github.com/ant-design/ant-design';

test('@live replaces the real GitHub README and preserves its repository paths', async ({
  context,
  page,
  extensionId,
}, testInfo) => {
  const baselineBrowser = await chromium.launch({
    channel: 'chromium',
    headless: true,
  });
  const baselinePage = await baselineBrowser.newPage({ locale: 'zh-CN' });

  try {
    await baselinePage.goto(liveRepositoryUrl, {
      waitUntil: 'domcontentloaded',
    });
    await expect(baselinePage.locator('article.markdown-body')).toContainText(
      'An enterprise-class UI design language and React UI library.',
    );
  } finally {
    await baselineBrowser.close();
  }

  const failedGitHubRequests: string[] = [];
  page.on('requestfailed', (request) => {
    const url = request.url();
    if (
      url.startsWith('https://github.com/') ||
      url.startsWith('https://api.github.com/')
    ) {
      failedGitHubRequests.push(url);
    }
  });

  await page.goto(liveRepositoryUrl, { waitUntil: 'domcontentloaded' });

  const article = page.locator('article.markdown-body');
  await expect(article).toContainText(
    '一套企业级 UI 设计语言和 React 组件库。',
  );
  await expect(article).toHaveAttribute(
    'data-readme-i18n-applied',
    /README-zh_CN\.md$/,
  );

  const changelog = page
    .locator('article.markdown-body a', { hasText: '更新日志' })
    .first();
  const changelogUrl = await changelog.evaluate(
    (link: HTMLAnchorElement) => link.href,
  );
  expect(changelogUrl).toMatch(
    /^https:\/\/github\.com\/ant-design\/ant-design\/blob\/[^/]+\/CHANGELOG\.zh-CN\.md$/,
  );

  await expect
    .poll(() =>
      page.locator('article.markdown-body img').evaluateAll((images) =>
        images.some(
          (image) =>
            (image as HTMLImageElement).complete &&
            (image as HTMLImageElement).naturalWidth > 0,
        ),
      ),
    )
    .toBe(true);

  const cdp = await context.newCDPSession(page);
  const browserVersion = await cdp.send('Browser.getVersion');
  const screenshotPath = testInfo.outputPath('live-ant-design.png');
  await article.scrollIntoViewIfNeeded();
  await page.screenshot({ path: screenshotPath, fullPage: false });

  const evidence = {
    extensionPath: '.output/chrome-mv3',
    extensionId,
    browserProduct: browserVersion.product,
    testedUrl: page.url(),
    selectedReadme: await article.getAttribute('data-readme-i18n-applied'),
    changelogUrl,
    decodedImage: true,
    failedGitHubRequests,
  };
  await testInfo.attach('live-evidence', {
    body: JSON.stringify(evidence, null, 2),
    contentType: 'application/json',
  });
  await testInfo.attach('live-screenshot', {
    path: screenshotPath,
    contentType: 'image/png',
  });
  console.log(`LIVE_EVIDENCE ${JSON.stringify(evidence)}`);
});
