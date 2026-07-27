// @vitest-environment happy-dom

import { describe, expect, it } from 'vitest';
import { normalizeRenderedReadmeUrls } from './readmeUrls';

describe('normalizeRenderedReadmeUrls', () => {
  const htmlUrl =
    'https://github.com/example/repo/blob/release/next/docs/README.zh-CN.md';

  it('rewrites README-relative links against the selected Blob URL', () => {
    const html = normalizeRenderedReadmeUrls(
      '<a href="../CHANGELOG.md">Changelog</a>',
      htmlUrl,
    );

    expect(html).toContain(
      'href="https://github.com/example/repo/blob/release/next/CHANGELOG.md"',
    );
  });

  it('rewrites relative media paths to raw repository URLs', () => {
    const html = normalizeRenderedReadmeUrls(
      [
        '<img src="../assets/logo.png">',
        '<source src="../assets/demo.webm"',
        ' srcset="../assets/logo.png 1x, ../assets/logo@2x.png 2x">',
        '<video poster="../assets/poster.png"></video>',
      ].join(''),
      htmlUrl,
    );

    expect(html).toContain(
      'src="https://github.com/example/repo/raw/release/next/assets/logo.png"',
    );
    expect(html).toContain(
      'src="https://github.com/example/repo/raw/release/next/assets/demo.webm"',
    );
    expect(html).toContain(
      'srcset="https://github.com/example/repo/raw/release/next/assets/logo.png 1x, https://github.com/example/repo/raw/release/next/assets/logo@2x.png 2x"',
    );
    expect(html).toContain(
      'poster="https://github.com/example/repo/raw/release/next/assets/poster.png"',
    );
  });

  it('preserves fragments and safe absolute links', () => {
    const html = normalizeRenderedReadmeUrls(
      [
        '<a href="#install">Install</a>',
        '<a href="https://example.com/docs">External</a>',
        '<img src="/example/repo/raw/main/logo.png">',
      ].join(''),
      htmlUrl,
    );

    expect(html).toContain('href="#install"');
    expect(html).toContain('href="https://example.com/docs"');
    expect(html).toContain('src="/example/repo/raw/main/logo.png"');
  });

  it('removes unsafe URL schemes', () => {
    const html = normalizeRenderedReadmeUrls(
      '<a href="javascript:alert(1)">Bad</a><img src="javascript:alert(2)">',
      htmlUrl,
    );

    expect(html).not.toContain('javascript:');
  });
});
