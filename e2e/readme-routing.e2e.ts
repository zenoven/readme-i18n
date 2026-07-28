import { expect, test } from './fixtures';
import { createGitHubFixture } from './githubFixture';

test('replaces the README at a simple branch root', async ({
  context,
  page,
}) => {
  const fixture = createGitHubFixture({ ref: 'main' });
  await fixture.install(context);

  await page.goto(`${fixture.repositoryUrl}/tree/main`);

  await expect(page.getByTestId('readme-file-name')).toHaveText(
    'README.zh-CN.md',
  );
  await expect(page.locator('#localized-title')).toHaveText(
    '中文 Fixture README',
  );
  expect(
    fixture.apiRequests.some(
      (url) => new URL(url).searchParams.get('ref') === 'main',
    ),
  ).toBe(true);
});

const excludedRoutes = [
  {
    name: 'Issue',
    url: (fixture: ReturnType<typeof createGitHubFixture>) => fixture.issueUrl,
    contentId: 'issue-content',
    text: 'Issue body must stay intact',
  },
  {
    name: 'pull request',
    url: (fixture: ReturnType<typeof createGitHubFixture>) => fixture.pullUrl,
    contentId: 'pull-content',
    text: 'Pull request body must stay intact',
  },
  {
    name: 'Blob',
    url: (fixture: ReturnType<typeof createGitHubFixture>) => fixture.blobUrl,
    contentId: 'blob-content',
    text: 'Blob page must stay intact',
  },
  {
    name: 'Actions',
    url: (fixture: ReturnType<typeof createGitHubFixture>) => fixture.actionsUrl,
    contentId: 'actions-content',
    text: 'Actions page must stay intact',
  },
] as const;

for (const excluded of excludedRoutes) {
  test(`does not touch a ${excluded.name} page or call the repository API`, async ({
    context,
    page,
  }) => {
    const fixture = createGitHubFixture();
    await fixture.install(context);

    await page.goto(excluded.url(fixture));

    await expect(page.locator(`#${excluded.contentId}`)).toContainText(
      excluded.text,
    );
    await page.waitForTimeout(500);
    expect(fixture.apiRequests).toEqual([]);
    await expect(page.locator('article.markdown-body')).not.toHaveAttribute(
      'data-readme-i18n-applied',
    );
  });
}
