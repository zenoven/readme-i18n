export interface RepositoryFile {
  name: string;
  path: string;
  htmlUrl: string;
  apiUrl?: string;
}

export interface ReadmeCandidate extends RepositoryFile {
  locale: string | null;
  isDefault: boolean;
}

export interface SelectReadmeReplacementOptions {
  files: RepositoryFile[];
  currentReadmeName: string | null;
  browserLanguages: readonly string[];
}

const README_EXTENSIONS = new Set([
  'adoc',
  'asciidoc',
  'markdown',
  'md',
  'mdx',
  'rst',
  'txt',
]);

export function discoverReadmeCandidates(
  files: readonly RepositoryFile[],
): ReadmeCandidate[] {
  return files.flatMap((file) => {
    const parsed = parseReadmeName(file.name);
    if (!parsed) return [];

    return [
      {
        ...file,
        locale: parsed.locale,
        isDefault: parsed.locale === null,
      },
    ];
  });
}

export function selectReadmeReplacement({
  files,
  currentReadmeName,
  browserLanguages,
}: SelectReadmeReplacementOptions): ReadmeCandidate | null {
  const candidates = discoverReadmeCandidates(files);
  const localized = candidates.filter((candidate) => candidate.locale);
  if (localized.length === 0) return null;

  const ranked = localized
    .map((candidate) => ({
      candidate,
      score: scoreCandidate(candidate, browserLanguages),
    }))
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score);

  const best = ranked[0]?.candidate;
  if (!best) return null;

  const current = currentReadmeName?.toLowerCase();
  if (current && best.name.toLowerCase() === current) return null;

  return best;
}

function parseReadmeName(name: string): Pick<ReadmeCandidate, 'locale'> | null {
  const parts = name.split('.');
  if (parts.length < 2) return null;

  const extension = parts.at(-1)?.toLowerCase();
  if (!extension || !README_EXTENSIONS.has(extension)) return null;

  const basename = parts.slice(0, -1).join('.');
  if (basename.toLowerCase() === 'readme') return { locale: null };

  const match = basename.match(/^readme[._-]([a-z]{2,3}(?:[._-][a-z0-9]{2,8}){0,2})$/i);
  if (!match) return null;

  const locale = normalizeLocale(match[1]);
  return locale ? { locale } : null;
}

function scoreCandidate(
  candidate: ReadmeCandidate,
  browserLanguages: readonly string[],
): number {
  if (!candidate.locale) return 0;

  const candidateLocale = normalizeLocale(candidate.locale);
  if (!candidateLocale) return 0;

  const candidateBase = getBaseLanguage(candidateLocale);
  let bestScore = 0;

  browserLanguages.forEach((language, index) => {
    const browserLocale = normalizeLocale(language);
    if (!browserLocale) return;

    const browserBase = getBaseLanguage(browserLocale);
    const priority = Math.max(0, 20 - index);

    if (candidateLocale.toLowerCase() === browserLocale.toLowerCase()) {
      bestScore = Math.max(bestScore, 200 + priority);
      return;
    }

    if (candidateBase === browserBase) {
      bestScore = Math.max(bestScore, 100 + priority);
    }
  });

  return bestScore;
}

function normalizeLocale(value: string): string | null {
  const normalized = value.trim().replace(/[_.]/g, '-');
  if (!normalized) return null;

  try {
    return Intl.getCanonicalLocales(normalized)[0] ?? null;
  } catch {
    return null;
  }
}

function getBaseLanguage(locale: string): string {
  return locale.split('-')[0].toLowerCase();
}
