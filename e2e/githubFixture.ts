import type { BrowserContext, Route } from '@playwright/test';

export interface FixtureOptions {
  owner?: string;
  repo?: string;
  ref?: string;
  localizedName?: string;
  localizedPath?: string;
  currentReadmeName?: string;
  currentReadmeHtml?: string;
  blobStatus?: number;
  blobDelayMs?: number;
  blobFailure?: boolean;
  blobHtml?: string;
  apiRenderedStatus?: number;
  apiRenderedDelayMs?: number;
  apiRenderedFailure?: boolean;
  apiRenderedHtml?: string;
  rootStatus?: number;
  rootDelayMs?: number;
  rootFailure?: boolean;
  rootFiles?: unknown[];
  rootPayload?: unknown;
}

export interface GitHubFixture {
  apiRequests: string[];
  githubRequests: string[];
  repositoryUrl: string;
  issueUrl: string;
  pullUrl: string;
  blobUrl: string;
  actionsUrl: string;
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
  currentReadmeName = 'README.md',
  currentReadmeHtml = '<h1 id="default-title">English Fixture README</h1>',
  blobStatus = 200,
  blobDelayMs = 0,
  blobFailure = false,
  blobHtml,
  apiRenderedStatus = 200,
  apiRenderedDelayMs = 0,
  apiRenderedFailure = false,
  apiRenderedHtml,
  rootStatus = 200,
  rootDelayMs = 0,
  rootFailure = false,
  rootFiles,
  rootPayload,
}: FixtureOptions = {}): GitHubFixture {
  const repositoryUrl = `https://github.com/${owner}/${repo}`;
  const issueUrl = `${repositoryUrl}/issues/123`;
  const pullUrl = `${repositoryUrl}/pull/456`;
  const blobUrl = `${repositoryUrl}/blob/${ref}/README.md`;
  const actionsUrl = `${repositoryUrl}/actions`;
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
  const repositoryHtml = repositoryPage({
    readmeName: currentReadmeName,
    readmeHtml: currentReadmeHtml,
  });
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
    pullUrl,
    blobUrl,
    actionsUrl,
    async install(context) {
      await context.route('https://api.github.com/**', async (route) => {
        const url = new URL(route.request().url());
        if (!url.pathname.startsWith(`/repos/${owner}/${repo}/`)) {
          await route.fallback();
          return;
        }
        apiRequests.push(url.toString());

        if (
          url.pathname === `/repos/${owner}/${repo}/contents` &&
          (!url.searchParams.has('ref') || url.searchParams.get('ref') === ref)
        ) {
          if (rootDelayMs > 0) {
            await new Promise((resolve) => setTimeout(resolve, rootDelayMs));
          }
          if (rootFailure) {
            await route.abort('failed');
            return;
          }
          await json(route, rootPayload ?? files, rootStatus);
          return;
        }

        if (url.toString().split('?')[0] === localizedApiUrl) {
          if (apiRenderedDelayMs > 0) {
            await new Promise((resolve) =>
              setTimeout(resolve, apiRenderedDelayMs),
            );
          }
          if (apiRenderedFailure) {
            await route.abort('failed');
            return;
          }
          await html(route, fallbackHtml, apiRenderedStatus);
          return;
        }

        await route.fulfill({ status: 404, body: '' });
      });

      await context.route('https://github.com/**', async (route) => {
        const url = new URL(route.request().url());
        if (!url.pathname.startsWith(`/${owner}/${repo}`)) {
          await route.fallback();
          return;
        }
        githubRequests.push(url.toString());

        if (url.pathname === `/${owner}/${repo}`) {
          await html(route, repositoryHtml);
          return;
        }

        if (url.pathname.startsWith(`/${owner}/${repo}/tree/`)) {
          await html(route, repositoryHtml);
          return;
        }

        if (url.pathname === `/${owner}/${repo}/issues/123`) {
          await html(route, issuePage());
          return;
        }

        if (url.pathname === `/${owner}/${repo}/pull/456`) {
          await html(
            route,
            nonReadmePage('pull-content', 'Pull request body must stay intact'),
          );
          return;
        }

        if (url.pathname === `/${owner}/${repo}/actions`) {
          await html(
            route,
            nonReadmePage('actions-content', 'Actions page must stay intact'),
          );
          return;
        }

        if (url.toString().split('?')[0] === localizedHtmlUrl) {
          if (blobDelayMs > 0) {
            await new Promise((resolve) => setTimeout(resolve, blobDelayMs));
          }
          if (blobFailure) {
            await route.abort('failed');
            return;
          }
          await route.fulfill({
            status: blobStatus,
            contentType: 'text/html',
            body: blobStatus === 200 ? defaultBlobHtml : '',
          });
          return;
        }

        if (url.pathname === `/${owner}/${repo}/blob/${ref}/README.md`) {
          await html(
            route,
            nonReadmePage('blob-content', 'Blob page must stay intact'),
          );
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

interface RepositoryPageOptions {
  readmeName?: string;
  readmeHtml?: string;
}

export function repositoryPage({
  readmeName = 'README.md',
  readmeHtml = '<h1 id="default-title">English Fixture README</h1>',
}: RepositoryPageOptions = {}): string {
  return [
    '<!doctype html><html><body>',
    '<main id="repo-content">',
    '<section id="readme-container">',
    `<span data-testid="readme-file-name">${readmeName}</span>`,
    `<article class="markdown-body">${readmeHtml}</article>`,
    '</section>',
    '</main>',
    '</body></html>',
  ].join('');
}

export function issuePage(): string {
  return nonReadmePage('issue-content', 'Issue body must stay intact');
}

export function nonReadmePage(id: string, text: string): string {
  return [
    '<!doctype html><html><body>',
    `<main id="${id}">`,
    `<article class="markdown-body"><h1>${text}</h1></article>`,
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

async function html(route: Route, body: string, status = 200): Promise<void> {
  await route.fulfill({
    status,
    contentType: 'text/html; charset=utf-8',
    body,
  });
}

async function json(route: Route, body: unknown, status = 200): Promise<void> {
  await route.fulfill({
    status,
    contentType: 'application/json',
    body: JSON.stringify(body),
  });
}
