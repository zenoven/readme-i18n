import { describe, expect, it } from 'vitest';
import {
  extractRenderedReadme,
  parseGitHubRepositoryLocation,
} from './githubPage';

describe('parseGitHubRepositoryLocation', () => {
  it('parses a repository root URL', () => {
    expect(parseGitHubRepositoryLocation('https://github.com/wxt-dev/wxt')).toEqual({
      owner: 'wxt-dev',
      repo: 'wxt',
      ref: null,
    });
  });

  it('parses a repository tree URL with a branch ref', () => {
    expect(
      parseGitHubRepositoryLocation('https://github.com/wxt-dev/wxt/tree/release/next'),
    ).toEqual({
      owner: 'wxt-dev',
      repo: 'wxt',
      ref: 'release/next',
    });
  });

  it('ignores non-repository GitHub URLs', () => {
    expect(parseGitHubRepositoryLocation('https://github.com/settings/profile')).toBeNull();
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
