export interface GitHubRepositoryRootRoute {
  kind: 'root';
  owner: string;
  repo: string;
}

export interface GitHubRepositoryTreeRoute {
  kind: 'tree';
  owner: string;
  repo: string;
  tailSegments: string[];
}

export type GitHubRepositoryRoute =
  | GitHubRepositoryRootRoute
  | GitHubRepositoryTreeRoute;

const NON_REPOSITORY_OWNERS = new Set([
  'about',
  'codespaces',
  'collections',
  'dashboard',
  'events',
  'explore',
  'features',
  'gist',
  'issues',
  'login',
  'marketplace',
  'new',
  'notifications',
  'orgs',
  'pricing',
  'pulls',
  'search',
  'settings',
  'sponsors',
  'topics',
  'trending',
]);

export function parseGitHubRepositoryRoute(
  href: string,
): GitHubRepositoryRoute | null {
  let url: URL;
  try {
    url = new URL(href);
  } catch {
    return null;
  }

  if (url.hostname !== 'github.com') return null;

  const parts = url.pathname.split('/').filter(Boolean);
  const [owner, repo, view, ...rest] = parts;
  if (!owner || !repo || NON_REPOSITORY_OWNERS.has(owner.toLowerCase())) {
    return null;
  }

  if (!view && parts.length === 2) {
    return { kind: 'root', owner, repo };
  }

  if (view !== 'tree' || rest.length === 0) return null;

  const tailSegments = rest.flatMap((part) => {
    try {
      return decodeURIComponent(part).split('/').filter(Boolean);
    } catch {
      return [];
    }
  });
  if (tailSegments.length === 0) return null;

  return { kind: 'tree', owner, repo, tailSegments };
}

export function extractRenderedReadme(html: string): string | null {
  if (typeof DOMParser !== 'undefined') {
    const document = new DOMParser().parseFromString(html, 'text/html');
    return document.querySelector('article.markdown-body')?.innerHTML ?? null;
  }

  const match = html.match(
    /<article\b[^>]*class=["'][^"']*\bmarkdown-body\b[^"']*["'][^>]*>([\s\S]*?)<\/article>/i,
  );

  return match?.[1] ?? null;
}
