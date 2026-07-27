import type { BrowserContext, Route } from '@playwright/test';

interface FixtureOptions {
  owner?: string;
  repo?: string;
  ref?: string;
  localizedName?: string;
  localizedPath?: string;
  blobStatus?: number;
  blobDelayMs?: number;
  blobHtml?: string;
  apiRenderedHtml?: string;
  rootFiles?: unknown[];
}

export interface GitHubFixture {
  apiRequests: string[];
  githubRequests: string[];
  repositoryUrl: string;
  issueUrl: string;
  install(context: BrowserContext): Promise<void>;
}

const svg = [
  '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16">',
  '<rect width="16" height="16" fill="#22c55e"/>',
  '</svg>',
].join('');

export function createGitHubFixture({
  owner = 'fixture-owner',
  repo = 'fixture-repo',
  ref = 'main',
  localizedName = 'README.zh-CN.md',
  localizedPath = localizedName,
  blobStatus = 200,
  blobDelayMs = 0,
  blobHtml,
  apiRenderedHtml,
  rootFiles,
}: FixtureOptions = {}): GitHubFixture {
  const repositoryUrl = `https://github.com/${owner}/${repo}`;
  const issueUrl = `${repositoryUrl}/issues/123`;
  const localizedApiUrl = `https://api.github.com/repos/${owner}/${repo}/contents/${localizedPath}`;
  const localizedHtmlUrl = `${repositoryUrl}/blob/${ref}/${localizedPath}`;
  const files =
    rootFiles ??
    [
      githubFile(
        owner,
        repo,
        'README.md',
        'README.md',
        `${repositoryUrl}/blob/${ref}/README.md`,
      ),
      githubFile(owner, repo, localizedName, localizedPath, localizedHtmlUrl),
    ];
  const defaultBlobHtml =
    blobHtml ??
    [
      '<article class="markdown-body">',
      '<h1 id="localized-title">中文 Fixture README</h1>',
      `<a id="relative-link" href="/${owner}/${repo}/blob/${ref}/CHANGELOG.md">更新日志</a>`,
      `<img id="relative-image" src="/${owner}/${repo}/raw/${ref}/assets/logo.svg">`,
      '</article>',
    ].join('');
  const fallbackHtml =
    apiRenderedHtml ??
    [
      '<article class="markdown-body">',
      '<h1 id="fallback-title">中文 API Fallback</h1>',
      '<a id="relative-link" href="CHANGELOG.md">更新日志</a>',
      '<img id="relative-image" src="assets/logo.svg">',
      '</article>',
    ].join('');
  const apiRequests: string[] = [];
  const githubRequests: string[] = [];

  return {
    apiRequests,
    githubRequests,
    repositoryUrl,
    issueUrl,
    async install(context) {
      await context.route('https://api.github.com/**', async (route) => {
        const url = new URL(route.request().url());
        apiRequests.push(url.toString());

        if (
          url.pathname === `/repos/${owner}/${repo}/contents` &&
          (!url.searchParams.has('ref') || url.searchParams.get('ref') === ref)
        ) {
          await json(route, files);
          return;
        }

        if (url.toString().split('?')[0] === localizedApiUrl) {
          await html(route, fallbackHtml);
          return;
        }

        await route.fulfill({ status: 404, body: '' });
      });

      await context.route('https://github.com/**', async (route) => {
        const url = new URL(route.request().url());
        githubRequests.push(url.toString());

        if (url.pathname === `/${owner}/${repo}`) {
          await html(route, repositoryPage());
          return;
        }

        if (url.pathname.startsWith(`/${owner}/${repo}/tree/`)) {
          await html(route, repositoryPage());
          return;
        }

        if (url.pathname === `/${owner}/${repo}/issues/123`) {
          await html(route, issuePage());
          return;
        }

        if (url.toString().split('?')[0] === localizedHtmlUrl) {
          if (blobDelayMs > 0) {
            await new Promise((resolve) => setTimeout(resolve, blobDelayMs));
          }
          await route.fulfill({
            status: blobStatus,
            contentType: 'text/html',
            body: blobStatus === 200 ? defaultBlobHtml : '',
          });
          return;
        }

        if (
          url.pathname === `/${owner}/${repo}/raw/${ref}/assets/logo.svg`
        ) {
          await route.fulfill({
            status: 200,
            contentType: 'image/svg+xml',
            body: svg,
          });
          return;
        }

        if (
          url.pathname === `/${owner}/${repo}/blob/${ref}/CHANGELOG.md`
        ) {
          await html(
            route,
            '<main><h1 id="changelog-title">Fixture Changelog</h1></main>',
          );
          return;
        }

        await route.fulfill({ status: 404, body: '' });
      });
    },
  };
}

export function repositoryPage(): string {
  return [
    '<!doctype html><html><body>',
    '<main id="repo-content">',
    '<section id="readme-container">',
    '<span data-testid="readme-file-name">README.md</span>',
    '<article class="markdown-body"><h1>English Fixture README</h1></article>',
    '</section>',
    '</main>',
    '</body></html>',
  ].join('');
}

export function issuePage(): string {
  return [
    '<!doctype html><html><body>',
    '<main id="issue-content">',
    '<article class="markdown-body"><h1>Issue body must stay intact</h1></article>',
    '</main>',
    '</body></html>',
  ].join('');
}

function githubFile(
  owner: string,
  repo: string,
  name: string,
  filePath: string,
  htmlUrl: string,
) {
  return {
    type: 'file',
    name,
    path: filePath,
    url: `https://api.github.com/repos/${owner}/${repo}/contents/${filePath}`,
    html_url: htmlUrl,
  };
}

async function html(route: Route, body: string): Promise<void> {
  await route.fulfill({ status: 200, contentType: 'text/html', body });
}

async function json(route: Route, body: unknown): Promise<void> {
  await route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify(body),
  });
}
