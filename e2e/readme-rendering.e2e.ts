import { expect, test } from './fixtures';
import { createGitHubFixture } from './githubFixture';

test('normalizes fallback links and media without preserving unsafe URLs', async ({
  context,
  page,
}) => {
  const fixture = createGitHubFixture({
    localizedPath: 'docs/README.zh-CN.md',
    blobStatus: 500,
    apiRenderedHtml: [
      '<article class="markdown-body">',
      '<h1 id="install">安全的 API Fallback</h1>',
      '<a id="parent-link" href="../CHANGELOG.md">上级更新日志</a>',
      '<a id="fragment-link" href="#install">安装</a>',
      '<a id="external-link" href="https://example.com/docs">外部文档</a>',
      '<a id="unsafe-link" href="javascript:alert(1)">危险链接</a>',
      '<img id="parent-image" src="../assets/logo.svg">',
      '<source id="media-source" src="../assets/demo.webm"',
      ' srcset="../assets/logo.svg 1x, ../assets/logo@2x.svg 2x">',
      '<video id="video" poster="../assets/poster.png"></video>',
      '</article>',
    ].join(''),
  });
  await fixture.install(context);

  await page.goto(fixture.repositoryUrl);

  await expect(page.locator('#install')).toHaveText('安全的 API Fallback');
  await expect(page.locator('#parent-link')).toHaveAttribute(
    'href',
    `${fixture.repositoryUrl}/blob/main/CHANGELOG.md`,
  );
  await expect(page.locator('#parent-image')).toHaveAttribute(
    'src',
    `${fixture.repositoryUrl}/raw/main/assets/logo.svg`,
  );
  await expect
    .poll(() =>
      page
        .locator('#parent-image')
        .evaluate((image: HTMLImageElement) => image.naturalWidth),
    )
    .toBeGreaterThan(0);
  await expect(page.locator('#fragment-link')).toHaveAttribute(
    'href',
    '#install',
  );
  await page.locator('#fragment-link').click();
  await expect(page).toHaveURL(`${fixture.repositoryUrl}#install`);
  await expect(page.locator('#install')).toBeVisible();
  await expect(page.locator('#external-link')).toHaveAttribute(
    'href',
    'https://example.com/docs',
  );
  await expect(page.locator('#unsafe-link')).not.toHaveAttribute('href');
  await expect(page.locator('#media-source')).toHaveAttribute(
    'src',
    `${fixture.repositoryUrl}/raw/main/assets/demo.webm`,
  );
  await expect(page.locator('#media-source')).toHaveAttribute(
    'srcset',
    [
      `${fixture.repositoryUrl}/raw/main/assets/logo.svg 1x`,
      `${fixture.repositoryUrl}/raw/main/assets/logo@2x.svg 2x`,
    ].join(', '),
  );
  await expect(page.locator('#video')).toHaveAttribute(
    'poster',
    `${fixture.repositoryUrl}/raw/main/assets/poster.png`,
  );
});
