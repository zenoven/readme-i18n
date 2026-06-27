import { extractRenderedReadme } from './githubPage';

export interface RenderedReadmeSource {
  apiUrl?: string;
  htmlUrl: string;
}

export type ReadmeFetch = (
  input: string | URL | Request,
  init?: RequestInit,
) => Promise<Response>;

export async function fetchRenderedReadmeHtml(
  source: RenderedReadmeSource,
  fetcher: ReadmeFetch = fetch,
): Promise<string | null> {
  if (source.apiUrl) {
    const rendered = await fetchFromContentsApi(source.apiUrl, fetcher);
    if (rendered) return rendered;
  }

  const response = await fetcher(source.htmlUrl);
  if (!response.ok) return null;

  return extractRenderedReadme(await response.text());
}

async function fetchFromContentsApi(
  apiUrl: string,
  fetcher: ReadmeFetch,
): Promise<string | null> {
  const response = await fetcher(apiUrl, {
    headers: {
      Accept: 'application/vnd.github.html+json',
    },
  });

  if (!response.ok) return null;
  return extractRenderedReadme(await response.text());
}
