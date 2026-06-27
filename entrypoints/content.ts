import { parseGitHubRepositoryLocation } from '@/src/githubPage';
import { collectPreferredLanguages } from '@/src/languages';
import { waitForElement } from '@/src/domWait';
import { fetchRenderedReadmeHtml } from '@/src/renderedReadme';
import {
  type RepositoryFile,
  selectReadmeReplacement,
} from '@/src/readmeCandidates';

interface GitHubContentItem {
  type: string;
  name: string;
  path: string;
  url: string;
  html_url: string;
}

export default defineContentScript({
  matches: ['https://github.com/*/*'],
  runAt: 'document_idle',
  async main() {
    const repository = parseGitHubRepositoryLocation(window.location.href);
    if (!repository) return;

    const currentArticle = await waitForElement<HTMLElement>('article.markdown-body', {
      timeoutMs: 15000,
    });
    if (!currentArticle || currentArticle.dataset.readmeI18nApplied === 'true') return;

    try {
      const files = await fetchRepositoryRootFiles(repository);
      const replacement = selectReadmeReplacement({
        files,
        currentReadmeName: findCurrentReadmeName(),
        browserLanguages: collectPreferredLanguages({
          extensionUiLanguage: browser.i18n.getUILanguage(),
          navigatorLanguages: navigator.languages,
          navigatorLanguage: navigator.language,
        }),
      });

      if (!replacement) return;

      const renderedReadme = await fetchRenderedReadmeHtml(replacement);
      if (!renderedReadme) return;

      currentArticle.innerHTML = renderedReadme;
      currentArticle.dataset.readmeI18nApplied = 'true';
      updateReadmeHeading(replacement.name);
    } catch {
      // Leave GitHub unchanged when network, API, rate limit, or DOM shape fails.
    }
  },
});

async function fetchRepositoryRootFiles(repository: {
  owner: string;
  repo: string;
  ref: string | null;
}): Promise<RepositoryFile[]> {
  const url = new URL(
    `https://api.github.com/repos/${repository.owner}/${repository.repo}/contents`,
  );

  if (repository.ref) {
    url.searchParams.set('ref', repository.ref);
  }

  const response = await fetch(url);
  if (!response.ok) return [];

  const payload: unknown = await response.json();
  if (!Array.isArray(payload)) return [];

  return payload.flatMap((item: GitHubContentItem) => {
    if (item.type !== 'file' || !item.name || !item.path || !item.html_url) {
      return [];
    }

    return [
      {
        name: item.name,
        path: item.path,
        apiUrl: item.url,
        htmlUrl: item.html_url,
      },
    ];
  });
}

function findCurrentReadmeName(): string | null {
  const explicitSelectors = [
    '[data-testid="readme-file-name"]',
    '[data-target="readme-toc.fileName"]',
    'a[title^="README"]',
  ];

  for (const selector of explicitSelectors) {
    const text = document.querySelector(selector)?.textContent?.trim();
    const readmeName = text?.match(/README[._\-\w]*\.\w+/i)?.[0];
    if (readmeName) return readmeName;
  }

  const article = document.querySelector('article.markdown-body');
  const surroundingText = article?.parentElement?.textContent ?? '';
  return surroundingText.match(/README[._\-\w]*\.\w+/i)?.[0] ?? null;
}

function updateReadmeHeading(name: string): void {
  const heading = document.querySelector<HTMLElement>(
    '[data-testid="readme-file-name"], [data-target="readme-toc.fileName"]',
  );

  if (heading) {
    heading.textContent = name;
  }
}
