import { chromium } from '@playwright/test';
import { expect, test } from './fixtures';

interface LiveRepositoryCase {
  slug: string;
  repositoryUrl: string;
  locale: string;
  defaultBranch: string;
  baselineText: string;
  selectedReadme: string;
  localizedText: string;
  relativeTarget: string;
  verifyDecodedImage?: boolean;
}

const liveRepositories: LiveRepositoryCase[] = [
  {
    slug: 'ant-design',
    repositoryUrl: 'https://github.com/ant-design/ant-design',
    locale: 'zh-CN',
    defaultBranch: 'master',
    baselineText:
      'An enterprise-class UI design language and React UI library.',
    selectedReadme: 'README-zh_CN.md',
    localizedText: '一套企业级 UI 设计语言和 React 组件库。',
    relativeTarget: 'CHANGELOG.zh-CN.md',
    verifyDecodedImage: true,
  },
  {
    slug: 'vue-composition-api',
    repositoryUrl: 'https://github.com/vuejs/composition-api',
    locale: 'zh-CN',
    defaultBranch: 'main',
    baselineText: 'Vue 2 plugin for Composition API',
    selectedReadme: 'README.zh-CN.md',
    localizedText: '用于提供 组合式 API 的 Vue 2 插件',
    relativeTarget: 'README.md',
  },
  {
    slug: 'awesome-mac',
    repositoryUrl: 'https://github.com/jaywcjlove/awesome-mac',
    locale: 'zh-CN',
    defaultBranch: 'master',
    baselineText:
      'This project is dedicated to collecting high-quality macOS software',
    selectedReadme: 'README-zh.md',
    localizedText: '本项目致力于收集优质的 macOS 软件',
    relativeTarget: 'README.md',
  },
  {
    slug: 'hello-github',
    repositoryUrl: 'https://github.com/521xueweihan/HelloGitHub',
    locale: 'en-US',
    defaultBranch: 'master',
    baselineText: '分享 GitHub 上有趣、入门级的开源项目',
    selectedReadme: 'README_en.md',
    localizedText:
      'Sharing interesting, beginner-friendly open-source projects from GitHub.',
    relativeTarget: 'README.md',
  },
];

for (const repository of liveRepositories) {
  test.describe(repository.slug, () => {
    test.use({ browserLocale: repository.locale });

    test(`@live selects ${repository.selectedReadme} on ${repository.repositoryUrl}`, async ({
      context,
      page,
      extensionId,
    }, testInfo) => {
      const baselineBrowser = await chromium.launch({
        channel: 'chromium',
        headless: true,
      });
      const baselinePage = await baselineBrowser.newPage({
        locale: repository.locale,
      });

      try {
        await baselinePage.goto(repository.repositoryUrl, {
          waitUntil: 'domcontentloaded',
        });
        await expect(
          baselinePage.locator('article.markdown-body'),
        ).toContainText(repository.baselineText);
      } finally {
        await baselineBrowser.close();
      }

      const failedGitHubRequests: string[] = [];
      const failedContractRequests: string[] = [];
      const failedContractResponses: Array<{ status: number; url: string }> = [];
      const repositoryPath = new URL(repository.repositoryUrl).pathname;
      const apiContentsPrefix =
        `https://api.github.com/repos/${repositoryPath.slice(1)}/contents`;
      const selectedBlobPath =
        `${repositoryPath}/blob/${repository.defaultBranch}/${repository.selectedReadme}`;
      const isContractUrl = (url: string) =>
        url.startsWith(apiContentsPrefix) || url.includes(selectedBlobPath);
      page.on('requestfailed', (request) => {
        const url = request.url();
        if (
          url.startsWith('https://github.com/') ||
          url.startsWith('https://api.github.com/')
        ) {
          failedGitHubRequests.push(url);
        }
        if (isContractUrl(url)) failedContractRequests.push(url);
      });
      page.on('response', (response) => {
        const url = response.url();
        if (response.status() >= 400 && isContractUrl(url)) {
          failedContractResponses.push({ status: response.status(), url });
        }
      });

      await page.goto(repository.repositoryUrl, {
        waitUntil: 'domcontentloaded',
      });

      const article = page.locator('article.markdown-body');
      await expect(article).toContainText(repository.localizedText);
      await expect(article).toHaveAttribute(
        'data-readme-i18n-applied',
        new RegExp(`${escapeRegExp(repository.selectedReadme)}$`),
      );

      const relativeLink = article.locator(
        `a[href$="/${repository.relativeTarget}"]`,
      ).first();
      await expect(relativeLink).toBeAttached();
      const relativeTargetUrl = await relativeLink.evaluate(
        (link: HTMLAnchorElement) => link.href,
      );
      expect(new URL(relativeTargetUrl).origin).toBe('https://github.com');
      expect(new URL(relativeTargetUrl).pathname).toMatch(
        new RegExp(
          `^${escapeRegExp(repositoryPath)}/blob/[^/]+/${escapeRegExp(repository.relativeTarget)}$`,
        ),
      );

      let decodedImage = false;
      if (repository.verifyDecodedImage) {
        await expect
          .poll(() =>
            article.locator('img').evaluateAll((images) =>
              images.some(
                (image) =>
                  (image as HTMLImageElement).complete &&
                  (image as HTMLImageElement).naturalWidth > 0,
              ),
            ),
          )
          .toBe(true);
        decodedImage = true;
      }

      const cdp = await context.newCDPSession(page);
      const browserVersion = await cdp.send('Browser.getVersion');
      const screenshotPath = testInfo.outputPath(
        `live-${repository.slug}.png`,
      );
      await article.scrollIntoViewIfNeeded();
      await page.screenshot({ path: screenshotPath, fullPage: false });

      const evidence = {
        extensionPath: '.output/chrome-mv3',
        extensionId,
        browserProduct: browserVersion.product,
        browserLocale: repository.locale,
        testedUrl: page.url(),
        selectedReadme: await article.getAttribute(
          'data-readme-i18n-applied',
        ),
        localizedText: repository.localizedText,
        relativeTargetUrl,
        decodedImage,
        failedGitHubRequests,
        failedContractRequests,
        failedContractResponses,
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
  });
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
