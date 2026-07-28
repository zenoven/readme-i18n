import { expect, test } from './fixtures';
import { createGitHubFixture } from './githubFixture';

test('falls back from an exact browser locale to a base-language README', async ({
  context,
  page,
}) => {
  const fixture = createGitHubFixture({
    localizedName: 'README-zh.md',
    blobHtml:
      '<article class="markdown-body"><h1 id="base-language-title">基础语言 README</h1></article>',
  });
  await fixture.install(context);

  await page.goto(fixture.repositoryUrl);

  await expect(page.getByTestId('readme-file-name')).toHaveText(
    'README-zh.md',
  );
  await expect(page.locator('#base-language-title')).toHaveText(
    '基础语言 README',
  );
});

test('leaves the original README unchanged when no locale matches', async ({
  context,
  page,
}) => {
  const fixture = createGitHubFixture({
    localizedName: 'README.ja.md',
    blobHtml:
      '<article class="markdown-body"><h1 id="japanese-title">日本語 README</h1></article>',
  });
  await fixture.install(context);

  await page.goto(fixture.repositoryUrl);
  await expect.poll(() => fixture.apiRequests.length).toBeGreaterThan(0);
  await page.waitForTimeout(250);

  await expect(page.getByTestId('readme-file-name')).toHaveText('README.md');
  await expect(page.locator('#default-title')).toHaveText(
    'English Fixture README',
  );
  await expect(page.locator('article.markdown-body')).not.toHaveAttribute(
    'data-readme-i18n-applied',
  );
  expect(
    fixture.githubRequests.some((url) => url.endsWith('/README.ja.md')),
  ).toBe(false);
});

test('does not refetch or replace a README that is already the best match', async ({
  context,
  page,
}) => {
  const fixture = createGitHubFixture({
    currentReadmeName: 'README.zh-CN.md',
    currentReadmeHtml:
      '<h1 id="current-localized-title">已经是中文 README</h1>',
  });
  await fixture.install(context);

  await page.goto(fixture.repositoryUrl);
  await expect.poll(() => fixture.apiRequests.length).toBeGreaterThan(0);
  await page.waitForTimeout(250);

  await expect(page.getByTestId('readme-file-name')).toHaveText(
    'README.zh-CN.md',
  );
  await expect(page.locator('#current-localized-title')).toHaveText(
    '已经是中文 README',
  );
  await expect(page.locator('article.markdown-body')).not.toHaveAttribute(
    'data-readme-i18n-applied',
  );
  expect(
    fixture.githubRequests.some((url) =>
      url.endsWith('/blob/main/README.zh-CN.md'),
    ),
  ).toBe(false);
});
