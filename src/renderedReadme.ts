import { extractRenderedReadme } from './githubPage';
import { normalizeRenderedReadmeUrls } from './readmeUrls';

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
  signal?: AbortSignal,
): Promise<string | null> {
  const blobResponse = await safeFetch(fetcher, source.htmlUrl, { signal });
  if (blobResponse?.ok) {
    const rendered = extractRenderedReadme(await blobResponse.text());
    if (rendered) {
      return normalizeRenderedReadmeUrls(rendered, source.htmlUrl);
    }
  }

  if (source.apiUrl) {
    const rendered = await fetchFromContentsApi(source.apiUrl, fetcher, signal);
    if (rendered) {
      return normalizeRenderedReadmeUrls(rendered, source.htmlUrl);
    }
  }

  return null;
}

async function fetchFromContentsApi(
  apiUrl: string,
  fetcher: ReadmeFetch,
  signal?: AbortSignal,
): Promise<string | null> {
  const response = await safeFetch(fetcher, apiUrl, {
    headers: {
      Accept: 'application/vnd.github.html+json',
    },
    signal,
  });

  if (!response?.ok) return null;
  return extractRenderedReadme(await response.text());
}

async function safeFetch(
  fetcher: ReadmeFetch,
  input: string,
  init?: RequestInit,
): Promise<Response | null> {
  try {
    return await fetcher(input, init);
  } catch {
    return null;
  }
}
