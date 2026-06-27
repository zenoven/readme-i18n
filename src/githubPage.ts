export interface GitHubRepositoryLocation {
  owner: string;
  repo: string;
  ref: string | null;
}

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

export function parseGitHubRepositoryLocation(
  href: string,
): GitHubRepositoryLocation | null {
  const url = new URL(href);
  if (url.hostname !== 'github.com') return null;

  const parts = url.pathname.split('/').filter(Boolean);
  const [owner, repo, view, ...rest] = parts;
  if (!owner || !repo || NON_REPOSITORY_OWNERS.has(owner.toLowerCase())) {
    return null;
  }

  return {
    owner,
    repo,
    ref: view === 'tree' && rest.length > 0 ? rest.join('/') : null,
  };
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
