import type { GitHubRepositoryRoute } from './githubPage';
import type { RepositoryFile } from './readmeCandidates';

interface GitHubContentItem {
  type?: unknown;
  name?: unknown;
  path?: unknown;
  url?: unknown;
  html_url?: unknown;
}

export interface ResolvedRepositoryRoot {
  owner: string;
  repo: string;
  ref: string | null;
  files: RepositoryFile[];
}

export type RepositoryFetch = (
  input: string | URL | Request,
  init?: RequestInit,
) => Promise<Response>;

export async function resolveRepositoryRoot(
  route: GitHubRepositoryRoute,
  fetcher: RepositoryFetch = fetch,
  signal?: AbortSignal,
): Promise<ResolvedRepositoryRoot | null> {
  if (route.kind === 'root') {
    const result = await fetchRootFiles(
      route.owner,
      route.repo,
      null,
      fetcher,
      signal,
    );
    if (result.kind !== 'success') return null;

    return {
      owner: route.owner,
      repo: route.repo,
      ref: null,
      files: result.files,
    };
  }

  for (let end = route.tailSegments.length; end >= 1; end -= 1) {
    if (signal?.aborted) return null;

    const ref = route.tailSegments.slice(0, end).join('/');
    const result = await fetchRootFiles(
      route.owner,
      route.repo,
      ref,
      fetcher,
      signal,
    );

    if (result.kind === 'not-found') continue;
    if (result.kind !== 'success') return null;

    const remainingPath = route.tailSegments.slice(end);
    if (remainingPath.length > 0) return null;

    return {
      owner: route.owner,
      repo: route.repo,
      ref,
      files: result.files,
    };
  }

  return null;
}

type RootFilesResult =
  | { kind: 'success'; files: RepositoryFile[] }
  | { kind: 'not-found' }
  | { kind: 'failure' };

async function fetchRootFiles(
  owner: string,
  repo: string,
  ref: string | null,
  fetcher: RepositoryFetch,
  signal?: AbortSignal,
): Promise<RootFilesResult> {
  const url = new URL(`https://api.github.com/repos/${owner}/${repo}/contents`);
  if (ref) url.searchParams.set('ref', ref);

  let response: Response;
  try {
    response = await fetcher(url.toString(), {
      headers: {
        Accept: 'application/vnd.github+json',
      },
      signal,
    });
  } catch {
    return { kind: 'failure' };
  }

  if (response.status === 404) return { kind: 'not-found' };
  if (!response.ok) return { kind: 'failure' };

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    return { kind: 'failure' };
  }
  if (!Array.isArray(payload)) return { kind: 'failure' };

  return {
    kind: 'success',
    files: payload.flatMap(toRepositoryFile),
  };
}

function toRepositoryFile(item: GitHubContentItem): RepositoryFile[] {
  if (
    item.type !== 'file' ||
    typeof item.name !== 'string' ||
    typeof item.path !== 'string' ||
    typeof item.html_url !== 'string'
  ) {
    return [];
  }

  return [
    {
      name: item.name,
      path: item.path,
      apiUrl: typeof item.url === 'string' ? item.url : undefined,
      htmlUrl: item.html_url,
    },
  ];
}
