// @vitest-environment happy-dom

import { beforeEach, describe, expect, it, vi } from 'vitest';
import { applyLocalizedReadme } from './applyLocalizedReadme';

const rootFiles = [
  {
    type: 'file',
    name: 'README.md',
    path: 'README.md',
    url: 'https://api.github.com/repos/example/repo/contents/README.md',
    html_url: 'https://github.com/example/repo/blob/main/README.md',
  },
  {
    type: 'file',
    name: 'README.zh-CN.md',
    path: 'README.zh-CN.md',
    url: 'https://api.github.com/repos/example/repo/contents/README.zh-CN.md',
    html_url: 'https://github.com/example/repo/blob/main/README.zh-CN.md',
  },
];

describe('applyLocalizedReadme', () => {
  beforeEach(() => {
    document.body.innerHTML = [
      '<section>',
      '<span data-testid="readme-file-name">README.md</span>',
      '<article class="markdown-body"><h1>English</h1></article>',
      '</section>',
    ].join('');
  });

  it('applies the selected rendered README on a repository root', async () => {
    const fetcher = vi.fn(async (input: string | URL | Request) => {
      const url = String(input);
      if (url === 'https://api.github.com/repos/example/repo/contents') {
        return Response.json(rootFiles);
      }
      if (url.endsWith('/blob/main/README.zh-CN.md')) {
        return new Response(
          '<article class="markdown-body"><h1>中文</h1></article>',
        );
      }
      return new Response('', { status: 404 });
    });
    const controller = new AbortController();

    await applyLocalizedReadme({
      startedHref: 'https://github.com/example/repo',
      getCurrentHref: () => 'https://github.com/example/repo',
      preferredLanguages: ['zh-CN'],
      signal: controller.signal,
      fetcher,
    });

    expect(document.querySelector('article')?.textContent).toBe('中文');
    expect(
      document.querySelector('[data-testid="readme-file-name"]')?.textContent,
    ).toBe('README.zh-CN.md');
  });

  it('uses the default candidate when GitHub has no explicit README heading', async () => {
    document.body.innerHTML = [
      '<table>',
      '<tr><td><a title="README.zh-CN.md">README.zh-CN.md</a></td></tr>',
      '<tr><td><a title="README.md">README.md</a></td></tr>',
      '</table>',
      '<section>',
      '<nav><a href="#">README</a></nav>',
      '<article class="markdown-body"><h1>English</h1></article>',
      '</section>',
    ].join('');
    const fetcher = vi.fn(async (input: string | URL | Request) => {
      const url = String(input);
      if (url === 'https://api.github.com/repos/example/repo/contents') {
        return Response.json(rootFiles);
      }
      if (url.endsWith('/blob/main/README.zh-CN.md')) {
        return new Response(
          '<article class="markdown-body"><h1>中文</h1></article>',
        );
      }
      return new Response('', { status: 404 });
    });

    await applyLocalizedReadme({
      startedHref: 'https://github.com/example/repo',
      getCurrentHref: () => 'https://github.com/example/repo',
      preferredLanguages: ['zh-CN'],
      signal: new AbortController().signal,
      fetcher,
    });

    expect(document.querySelector('article')?.textContent).toBe('中文');
    expect(
      document.querySelector('article')?.dataset.readmeI18nApplied,
    ).toContain('README.zh-CN.md');
  });

  it('does not fetch or modify an Issue page', async () => {
    const fetcher = vi.fn();
    const controller = new AbortController();

    await applyLocalizedReadme({
      startedHref: 'https://github.com/example/repo/issues/123',
      getCurrentHref: () => 'https://github.com/example/repo/issues/123',
      preferredLanguages: ['zh-CN'],
      signal: controller.signal,
      fetcher,
    });

    expect(fetcher).not.toHaveBeenCalled();
    expect(document.querySelector('article')?.textContent).toBe('English');
  });

  it('does not apply a late response after navigation', async () => {
    let resolveBlob: ((response: Response) => void) | undefined;
    let currentHref = 'https://github.com/example/repo';
    const fetcher = vi.fn(async (input: string | URL | Request) => {
      const url = String(input);
      if (url === 'https://api.github.com/repos/example/repo/contents') {
        return Response.json(rootFiles);
      }
      if (url.endsWith('/blob/main/README.zh-CN.md')) {
        return await new Promise<Response>((resolve) => {
          resolveBlob = resolve;
        });
      }
      return new Response('', { status: 404 });
    });
    const controller = new AbortController();

    const applying = applyLocalizedReadme({
      startedHref: currentHref,
      getCurrentHref: () => currentHref,
      preferredLanguages: ['zh-CN'],
      signal: controller.signal,
      fetcher,
    });

    await vi.waitFor(() => expect(resolveBlob).toBeTypeOf('function'));
    currentHref = 'https://github.com/example/repo/issues/123';
    controller.abort();
    resolveBlob?.(
      new Response('<article class="markdown-body"><h1>太迟了</h1></article>'),
    );
    await applying;

    expect(document.querySelector('article')?.textContent).toBe('English');
  });

  it('leaves the current README unchanged when rendering fails', async () => {
    const fetcher = vi.fn(async (input: string | URL | Request) => {
      const url = String(input);
      if (url === 'https://api.github.com/repos/example/repo/contents') {
        return Response.json(rootFiles);
      }
      return new Response('', { status: 500 });
    });
    const controller = new AbortController();

    await applyLocalizedReadme({
      startedHref: 'https://github.com/example/repo',
      getCurrentHref: () => 'https://github.com/example/repo',
      preferredLanguages: ['zh-CN'],
      signal: controller.signal,
      fetcher,
    });

    expect(document.querySelector('article')?.textContent).toBe('English');
    expect(
      document.querySelector('[data-testid="readme-file-name"]')?.textContent,
    ).toBe('README.md');
  });
});
