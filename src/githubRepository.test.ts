import { describe, expect, it, vi } from 'vitest';
import { resolveRepositoryRoot } from './githubRepository';
import type { GitHubRepositoryRoute } from './githubPage';

const rootFiles = [
  {
    type: 'file',
    name: 'README.md',
    path: 'README.md',
    url: 'https://api.github.com/repos/example/repo/contents/README.md',
    html_url: 'https://github.com/example/repo/blob/main/README.md',
  },
];

describe('resolveRepositoryRoot', () => {
  it('fetches the default repository root without a ref', async () => {
    const fetcher = vi.fn(async () => Response.json(rootFiles));
    const route: GitHubRepositoryRoute = {
      kind: 'root',
      owner: 'example',
      repo: 'repo',
    };

    const resolved = await resolveRepositoryRoot(route, fetcher);

    expect(resolved?.ref).toBeNull();
    expect(resolved?.files[0]?.name).toBe('README.md');
    expect(fetcher).toHaveBeenCalledWith(
      'https://api.github.com/repos/example/repo/contents',
      expect.objectContaining({ signal: undefined }),
    );
  });

  it('selects the longest valid slash-containing ref', async () => {
    const calls: string[] = [];
    const fetcher = vi.fn(async (input: string | URL | Request) => {
      const url = new URL(String(input));
      const ref = url.searchParams.get('ref');
      calls.push(ref ?? '');
      return ref === 'release/next'
        ? Response.json(rootFiles)
        : new Response('', { status: 404 });
    });

    const resolved = await resolveRepositoryRoot(
      {
        kind: 'tree',
        owner: 'example',
        repo: 'repo',
        tailSegments: ['release', 'next'],
      },
      fetcher,
    );

    expect(resolved?.ref).toBe('release/next');
    expect(calls).toEqual(['release/next']);
  });

  it('recognizes a tree subdirectory and refuses to return repository files', async () => {
    const calls: string[] = [];
    const fetcher = vi.fn(async (input: string | URL | Request) => {
      const url = new URL(String(input));
      const ref = url.searchParams.get('ref');
      calls.push(ref ?? '');
      return ref === 'main'
        ? Response.json(rootFiles)
        : new Response('', { status: 404 });
    });

    const resolved = await resolveRepositoryRoot(
      {
        kind: 'tree',
        owner: 'example',
        repo: 'repo',
        tailSegments: ['main', 'src'],
      },
      fetcher,
    );

    expect(resolved).toBeNull();
    expect(calls).toEqual(['main/src', 'main']);
  });

  it('does not retry shorter refs after a terminal API failure', async () => {
    const fetcher = vi.fn(async () => new Response('', { status: 403 }));

    const resolved = await resolveRepositoryRoot(
      {
        kind: 'tree',
        owner: 'example',
        repo: 'repo',
        tailSegments: ['release', 'next'],
      },
      fetcher,
    );

    expect(resolved).toBeNull();
    expect(fetcher).toHaveBeenCalledTimes(1);
  });
});
