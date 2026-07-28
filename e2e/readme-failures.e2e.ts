import { expect, test } from './fixtures';
import { createGitHubFixture } from './githubFixture';

const rootFailures = [
  { name: '403 response', options: { rootStatus: 403 } },
  { name: '429 response', options: { rootStatus: 429 } },
  { name: '5xx response', options: { rootStatus: 500 } },
  { name: 'network failure', options: { rootFailure: true } },
  { name: 'malformed payload', options: { rootPayload: { message: 'bad' } } },
] as const;

for (const failure of rootFailures) {
  test(`leaves GitHub unchanged after a repository API ${failure.name}`, async ({
    context,
    page,
  }) => {
    const fixture = createGitHubFixture(failure.options);
    const pageErrors: string[] = [];
    page.on('pageerror', (error) => pageErrors.push(error.message));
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
    expect(pageErrors).toEqual([]);
  });
}

test('leaves GitHub unchanged when both Blob and API rendering fail', async ({
  context,
  page,
}) => {
  const fixture = createGitHubFixture({
    blobStatus: 500,
    apiRenderedStatus: 500,
  });
  await fixture.install(context);

  await page.goto(fixture.repositoryUrl);
  await expect
    .poll(() =>
      fixture.apiRequests.some((url) =>
        url.endsWith('/contents/README.zh-CN.md'),
      ),
    )
    .toBe(true);
  await page.waitForTimeout(250);

  await expect(page.getByTestId('readme-file-name')).toHaveText('README.md');
  await expect(page.locator('#default-title')).toHaveText(
    'English Fixture README',
  );
  await expect(page.locator('article.markdown-body')).not.toHaveAttribute(
    'data-readme-i18n-applied',
  );
});
