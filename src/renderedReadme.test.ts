import { describe, expect, it } from 'vitest';
import { fetchRenderedReadmeHtml } from './renderedReadme';

describe('fetchRenderedReadmeHtml', () => {
  it('fetches rendered README HTML from the GitHub contents API first', async () => {
    const calls: Array<{ input: string; accept: string | null }> = [];
    const fetcher = async (input: string | URL | Request, init?: RequestInit) => {
      calls.push({
        input: String(input),
        accept: new Headers(init?.headers).get('accept'),
      });

      return new Response(
        '<div id="file"><article class="markdown-body"><h1>中文 README</h1></article></div>',
        { status: 200 },
      );
    };

    const html = await fetchRenderedReadmeHtml(
      {
        apiUrl: 'https://api.github.com/repos/example/repo/contents/README_zh.md',
        htmlUrl: 'https://github.com/example/repo/blob/main/README_zh.md',
      },
      fetcher,
    );

    expect(html).toBe('<h1>中文 README</h1>');
    expect(calls).toEqual([
      {
        input: 'https://api.github.com/repos/example/repo/contents/README_zh.md',
        accept: 'application/vnd.github.html+json',
      },
    ]);
  });

  it('falls back to the GitHub blob page when the contents API cannot render HTML', async () => {
    const calls: string[] = [];
    const fetcher = async (input: string | URL | Request) => {
      calls.push(String(input));
      if (calls.length === 1) {
        return new Response('not rendered', { status: 200 });
      }

      return new Response(
        '<html><body><article class="markdown-body"><p>fallback</p></article></body></html>',
        { status: 200 },
      );
    };

    const html = await fetchRenderedReadmeHtml(
      {
        apiUrl: 'https://api.github.com/repos/example/repo/contents/README_zh.md',
        htmlUrl: 'https://github.com/example/repo/blob/main/README_zh.md',
      },
      fetcher,
    );

    expect(html).toBe('<p>fallback</p>');
    expect(calls).toEqual([
      'https://api.github.com/repos/example/repo/contents/README_zh.md',
      'https://github.com/example/repo/blob/main/README_zh.md',
    ]);
  });
});
