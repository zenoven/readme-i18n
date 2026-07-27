import { describe, expect, it } from 'vitest';
import {
  extractRenderedReadme,
  parseGitHubRepositoryRoute,
} from './githubPage';

describe('parseGitHubRepositoryRoute', () => {
  it('parses a repository root URL', () => {
    expect(parseGitHubRepositoryRoute('https://github.com/wxt-dev/wxt')).toEqual({
      kind: 'root',
      owner: 'wxt-dev',
      repo: 'wxt',
    });
  });

  it('keeps a repository tree tail unresolved', () => {
    expect(
      parseGitHubRepositoryRoute(
        'https://github.com/wxt-dev/wxt/tree/release/next',
      ),
    ).toEqual({
      kind: 'tree',
      owner: 'wxt-dev',
      repo: 'wxt',
      tailSegments: ['release', 'next'],
    });
  });

  it('ignores non-repository GitHub URLs', () => {
    expect(
      parseGitHubRepositoryRoute('https://github.com/settings/profile'),
    ).toBeNull();
  });

  it.each([
    'https://github.com/example/repo/issues/123',
    'https://github.com/example/repo/pull/456',
    'https://github.com/example/repo/blob/main/README.md',
    'https://github.com/example/repo/actions',
  ])('rejects non-Code repository routes: %s', (href) => {
    expect(parseGitHubRepositoryRoute(href)).toBeNull();
  });

  it('decodes an encoded slash in a tree ref', () => {
    expect(
      parseGitHubRepositoryRoute(
        'https://github.com/example/repo/tree/release%2Fnext',
      ),
    ).toEqual({
      kind: 'tree',
      owner: 'example',
      repo: 'repo',
      tailSegments: ['release', 'next'],
    });
  });
});

describe('extractRenderedReadme', () => {
  it('returns the rendered README article from GitHub HTML', () => {
    const html = `
      <html>
        <body>
          <article class="markdown-body entry-content container-lg">
            <h1>Hello</h1>
          </article>
        </body>
      </html>
    `;

    expect(extractRenderedReadme(html)).toContain('<h1>Hello</h1>');
  });
});
