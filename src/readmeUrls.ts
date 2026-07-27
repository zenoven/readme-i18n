const LINK_SCHEMES = new Set(['http:', 'https:', 'mailto:', 'tel:']);
const MEDIA_SCHEMES = new Set(['http:', 'https:']);

export function normalizeRenderedReadmeUrls(
  html: string,
  htmlUrl: string,
): string {
  const document = new DOMParser().parseFromString(
    `<body data-readme-i18n-root>${html}</body>`,
    'text/html',
  );
  const root = document.querySelector<HTMLElement>(
    'body[data-readme-i18n-root]',
  );
  if (!root) return html;

  root.querySelectorAll<HTMLElement>('a[href]').forEach((element) => {
    normalizeAttribute(element, 'href', htmlUrl, 'link');
  });

  root
    .querySelectorAll<HTMLElement>('img[src], source[src], video[src]')
    .forEach((element) => {
      normalizeAttribute(element, 'src', htmlUrl, 'media');
    });

  root.querySelectorAll<HTMLElement>('video[poster]').forEach((element) => {
    normalizeAttribute(element, 'poster', htmlUrl, 'media');
  });

  root.querySelectorAll<HTMLElement>('source[srcset], img[srcset]').forEach(
    (element) => {
      const srcset = element.getAttribute('srcset');
      if (!srcset) return;

      const normalized = normalizeSrcset(srcset, htmlUrl);
      if (normalized) {
        element.setAttribute('srcset', normalized);
      } else {
        element.removeAttribute('srcset');
      }
    },
  );

  return root.innerHTML;
}

function normalizeAttribute(
  element: HTMLElement,
  attribute: string,
  htmlUrl: string,
  kind: 'link' | 'media',
): void {
  const value = element.getAttribute(attribute)?.trim();
  if (!value) return;

  const normalized = normalizeUrl(value, htmlUrl, kind);
  if (normalized) {
    element.setAttribute(attribute, normalized);
  } else {
    element.removeAttribute(attribute);
  }
}

function normalizeUrl(
  value: string,
  htmlUrl: string,
  kind: 'link' | 'media',
): string | null {
  if (kind === 'link' && value.startsWith('#')) return value;
  if (value.startsWith('/') && !value.startsWith('//')) return value;

  let resolved: URL;
  try {
    resolved = new URL(value, htmlUrl);
  } catch {
    return null;
  }

  const allowedSchemes = kind === 'link' ? LINK_SCHEMES : MEDIA_SCHEMES;
  if (!allowedSchemes.has(resolved.protocol)) return null;

  if (kind === 'media' && resolved.hostname === 'github.com') {
    resolved.pathname = resolved.pathname.replace(
      /^\/([^/]+)\/([^/]+)\/blob\//,
      '/$1/$2/raw/',
    );
  }

  return resolved.href;
}

function normalizeSrcset(value: string, htmlUrl: string): string | null {
  const entries = value
    .split(',')
    .map((entry) => entry.trim())
    .filter(Boolean)
    .flatMap((entry) => {
      const match = entry.match(/^(\S+)(\s+.+)?$/);
      if (!match) return [];

      const normalized = normalizeUrl(match[1], htmlUrl, 'media');
      if (!normalized) return [];

      return [`${normalized}${match[2] ?? ''}`];
    });

  return entries.length > 0 ? entries.join(', ') : null;
}
