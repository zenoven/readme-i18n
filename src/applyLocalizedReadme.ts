import { waitForElement } from './domWait';
import { parseGitHubRepositoryRoute } from './githubPage';
import {
  resolveRepositoryRoot,
  type RepositoryFetch,
} from './githubRepository';
import {
  discoverReadmeCandidates,
  selectReadmeReplacement,
} from './readmeCandidates';
import { fetchRenderedReadmeHtml } from './renderedReadme';

export interface ApplyLocalizedReadmeOptions {
  startedHref: string;
  getCurrentHref: () => string;
  preferredLanguages: readonly string[];
  signal: AbortSignal;
  documentRoot?: Document;
  fetcher?: RepositoryFetch;
}

export async function applyLocalizedReadme({
  startedHref,
  getCurrentHref,
  preferredLanguages,
  signal,
  documentRoot = document,
  fetcher = fetch,
}: ApplyLocalizedReadmeOptions): Promise<void> {
  const route = parseGitHubRepositoryRoute(startedHref);
  if (!route || signal.aborted) return;

  const repository = await resolveRepositoryRoot(route, fetcher, signal);
  if (!repository || isStale()) return;

  const currentArticle = await waitForElement<HTMLElement>(
    'article.markdown-body',
    {
      timeoutMs: 15000,
      root: documentRoot,
      signal,
    },
  );
  if (!currentArticle || isStale() || !currentArticle.isConnected) return;

  const currentReadmeName =
    findCurrentReadmeName(documentRoot, currentArticle) ??
    discoverReadmeCandidates(repository.files).find(
      (candidate) => candidate.isDefault,
    )?.name ??
    null;
  if (!currentReadmeName) return;

  const replacement = selectReadmeReplacement({
    files: repository.files,
    currentReadmeName,
    browserLanguages: preferredLanguages,
  });
  if (!replacement) return;

  if (currentArticle.dataset.readmeI18nApplied === replacement.htmlUrl) return;

  const renderedReadme = await fetchRenderedReadmeHtml(
    replacement,
    fetcher,
    signal,
  );
  if (!renderedReadme || isStale() || !currentArticle.isConnected) return;

  currentArticle.innerHTML = renderedReadme;
  currentArticle.dataset.readmeI18nApplied = replacement.htmlUrl;
  updateReadmeHeading(documentRoot, replacement.name);

  function isStale(): boolean {
    return signal.aborted || getCurrentHref() !== startedHref;
  }
}

function findCurrentReadmeName(
  documentRoot: Document,
  article: HTMLElement,
): string | null {
  const explicitSelectors = [
    '[data-testid="readme-file-name"]',
    '[data-target="readme-toc.fileName"]',
  ];

  for (const selector of explicitSelectors) {
    const text = documentRoot.querySelector(selector)?.textContent?.trim();
    const readmeName = text?.match(/README[._\-\w]*\.\w+/i)?.[0];
    if (readmeName) return readmeName;
  }

  const surroundingText = article.parentElement?.textContent ?? '';
  return surroundingText.match(/README[._\-\w]*\.\w+/i)?.[0] ?? null;
}

function updateReadmeHeading(documentRoot: Document, name: string): void {
  const heading = documentRoot.querySelector<HTMLElement>(
    '[data-testid="readme-file-name"], [data-target="readme-toc.fileName"]',
  );

  if (heading) heading.textContent = name;
}
