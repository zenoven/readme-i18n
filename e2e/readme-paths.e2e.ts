import { expect, test } from './fixtures';
import { createGitHubFixture, issuePage, repositoryPage } from './githubFixture';

test('loads the built production extension and preserves Blob-rewritten paths', async ({
  context,
  extensionId,
  page,
}) => {
  expect(extensionId).toMatch(/^[a-p]{32}$/);
  const fixture = createGitHubFixture();
  await fixture.install(context);

  await page.goto(fixture.repositoryUrl);

  await expect(page.getByTestId('readme-file-name')).toHaveText(
    'README.zh-CN.md',
  );
  await expect(page.locator('#localized-title')).toHaveText(
    '中文 Fixture README',
  );
  await expect
    .poll(() =>
      page
        .locator('#relative-link')
        .evaluate((link: HTMLAnchorElement) => link.href),
    )
    .toBe(
      'https://github.com/fixture-owner/fixture-repo/blob/main/CHANGELOG.md',
    );
  await expect(page.locator('#relative-image')).toHaveJSProperty(
    'complete',
    true,
  );
  await expect
    .poll(() =>
      page
        .locator('#relative-image')
        .evaluate((image: HTMLImageElement) => image.naturalWidth),
    )
    .toBeGreaterThan(0);
  expect(
    fixture.githubRequests.some((url) =>
      url.endsWith('/fixture-owner/fixture-repo/raw/main/assets/logo.svg'),
    ),
  ).toBe(true);

  await page.locator('#relative-link').click();
  await expect(page).toHaveURL(
    'https://github.com/fixture-owner/fixture-repo/blob/main/CHANGELOG.md',
  );
  await expect(page.locator('#changelog-title')).toHaveText(
    'Fixture Changelog',
  );
});

test('normalizes relative paths when the Blob page falls back to the API', async ({
  context,
  page,
}) => {
  const fixture = createGitHubFixture({ blobStatus: 500 });
  await fixture.install(context);

  await page.goto(fixture.repositoryUrl);

  await expect(page.locator('#fallback-title')).toHaveText(
    '中文 API Fallback',
  );
  await expect(page.locator('#relative-link')).toHaveAttribute(
    'href',
    'https://github.com/fixture-owner/fixture-repo/blob/main/CHANGELOG.md',
  );
  await expect(page.locator('#relative-image')).toHaveAttribute(
    'src',
    'https://github.com/fixture-owner/fixture-repo/raw/main/assets/logo.svg',
  );
  await expect
    .poll(() =>
      page
        .locator('#relative-image')
        .evaluate((image: HTMLImageElement) => image.naturalWidth),
    )
    .toBeGreaterThan(0);
});

test('does not touch Issue pages or call the repository API', async ({
  context,
  page,
}) => {
  const fixture = createGitHubFixture();
  await fixture.install(context);

  await page.goto(fixture.issueUrl);

  await expect(page.locator('#issue-content')).toContainText(
    'Issue body must stay intact',
  );
  await page.waitForTimeout(500);
  expect(fixture.apiRequests).toEqual([]);
});

test('resolves slash refs but refuses tree subdirectories', async ({
  context,
  page,
}) => {
  const fixture = createGitHubFixture({ ref: 'release/next' });
  await fixture.install(context);

  await page.goto(`${fixture.repositoryUrl}/tree/release/next`);
  await expect(page.getByTestId('readme-file-name')).toHaveText(
    'README.zh-CN.md',
  );
  expect(
    fixture.apiRequests.some(
      (url) => new URL(url).searchParams.get('ref') === 'release/next',
    ),
  ).toBe(true);

  fixture.apiRequests.length = 0;
  await context.unroute('https://github.com/**');
  await context.route('https://github.com/**', async (route) => {
    const url = new URL(route.request().url());
    if (url.pathname === '/fixture-owner/fixture-repo/tree/main/src') {
      await route.fulfill({
        status: 200,
        contentType: 'text/html',
        body: repositoryPage(),
      });
      return;
    }
    await route.fulfill({ status: 404, body: '' });
  });
  await context.unroute('https://api.github.com/**');
  await context.route('https://api.github.com/**', async (route) => {
    const url = new URL(route.request().url());
    fixture.apiRequests.push(url.toString());
    const ref = url.searchParams.get('ref');
    if (ref === 'main') {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify([]),
      });
    } else {
      await route.fulfill({ status: 404, body: '' });
    }
  });

  await page.goto(`${fixture.repositoryUrl}/tree/main/src`);
  await expect(page.getByTestId('readme-file-name')).toHaveText('README.md');
  await expect(page.locator('article.markdown-body')).toContainText(
    'English Fixture README',
  );
  expect(
    fixture.apiRequests.map((url) => new URL(url).searchParams.get('ref')),
  ).toEqual(['main/src', 'main']);
});

test('reacts to SPA navigation and leaves non-target pages intact', async ({
  context,
  page,
}) => {
  const fixture = createGitHubFixture();
  await fixture.install(context);

  await page.goto(fixture.issueUrl);
  await expect(page.locator('#issue-content')).toContainText(
    'Issue body must stay intact',
  );

  await page.evaluate(
    ({ url, body }) => {
      history.pushState({}, '', url);
      document.body.innerHTML = body;
    },
    { url: fixture.repositoryUrl, body: repositoryPage() },
  );

  await expect(page.getByTestId('readme-file-name')).toHaveText(
    'README.zh-CN.md',
  );
  await expect(page.locator('#localized-title')).toBeVisible();

  await page.evaluate(
    ({ url, body }) => {
      history.pushState({}, '', url);
      document.body.innerHTML = body;
    },
    { url: fixture.issueUrl, body: issuePage() },
  );

  await expect(page.locator('#issue-content')).toContainText(
    'Issue body must stay intact',
  );
  await page.waitForTimeout(500);
  await expect(page.locator('#issue-content')).not.toContainText(
    '中文 Fixture README',
  );
});

test('aborts a late README response after SPA navigation', async ({
  context,
  page,
}) => {
  const fixture = createGitHubFixture({ blobDelayMs: 1500 });
  await fixture.install(context);

  await page.goto(fixture.repositoryUrl);
  await expect
    .poll(() =>
      fixture.githubRequests.some((url) =>
        url.endsWith('/blob/main/README.zh-CN.md'),
      ),
    )
    .toBe(true);

  await page.evaluate(
    ({ url, body }) => {
      history.pushState({}, '', url);
      document.body.innerHTML = body;
    },
    { url: fixture.issueUrl, body: issuePage() },
  );

  await expect(page.locator('#issue-content')).toContainText(
    'Issue body must stay intact',
  );
  await page.waitForTimeout(2000);
  await expect(page.locator('#issue-content')).not.toContainText(
    '中文 Fixture README',
  );
  await expect(page.locator('#issue-content')).not.toContainText('太迟了');
});

test('never applies repository A after rapid SPA navigation to repository B', async ({
  context,
  page,
}) => {
  const fixtureA = createGitHubFixture({
    owner: 'fixture-owner-a',
    repo: 'fixture-repo-a',
    blobDelayMs: 1500,
    blobHtml:
      '<article class="markdown-body"><h1 id="repository-a-title">仓库 A 的延迟响应</h1></article>',
  });
  const fixtureB = createGitHubFixture({
    owner: 'fixture-owner-b',
    repo: 'fixture-repo-b',
    blobHtml:
      '<article class="markdown-body"><h1 id="repository-b-title">仓库 B 的 README</h1></article>',
  });
  await fixtureA.install(context);
  await fixtureB.install(context);

  await page.goto(fixtureA.repositoryUrl);
  await expect
    .poll(() =>
      fixtureA.githubRequests.some((url) =>
        url.endsWith('/blob/main/README.zh-CN.md'),
      ),
    )
    .toBe(true);

  await page.evaluate(
    ({ url, body }) => {
      history.pushState({}, '', url);
      document.body.innerHTML = body;
    },
    { url: fixtureB.repositoryUrl, body: repositoryPage() },
  );

  await expect(page.locator('#repository-b-title')).toHaveText(
    '仓库 B 的 README',
  );
  await page.waitForTimeout(2000);
  await expect(page.locator('#repository-b-title')).toHaveText(
    '仓库 B 的 README',
  );
  await expect(page.locator('article.markdown-body')).not.toContainText(
    '仓库 A 的延迟响应',
  );
  expect(fixtureB.apiRequests.length).toBeGreaterThan(0);
});

test('is idempotent when the same location event is repeated', async ({
  context,
  page,
}) => {
  const fixture = createGitHubFixture();
  await fixture.install(context);

  await page.goto(fixture.repositoryUrl);
  await expect(page.locator('#localized-title')).toHaveText(
    '中文 Fixture README',
  );
  const articleHtml = await page.locator('article.markdown-body').innerHTML();
  const apiRequestCount = fixture.apiRequests.length;
  const githubRequestCount = fixture.githubRequests.length;

  await page.evaluate(() => {
    window.dispatchEvent(new Event('wxt:locationchange'));
    window.dispatchEvent(new Event('wxt:locationchange'));
    window.dispatchEvent(new Event('wxt:locationchange'));
  });
  await page.waitForTimeout(750);

  await expect(page.locator('article.markdown-body')).toHaveAttribute(
    'data-readme-i18n-applied',
    /README\.zh-CN\.md$/,
  );
  expect(await page.locator('article.markdown-body').innerHTML()).toBe(
    articleHtml,
  );
  expect(fixture.apiRequests).toHaveLength(apiRequestCount);
  expect(fixture.githubRequests).toHaveLength(githubRequestCount);
});
