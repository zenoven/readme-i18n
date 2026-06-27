export interface PreferredLanguageSources {
  extensionUiLanguage?: string | null;
  navigatorLanguages?: readonly string[] | null;
  navigatorLanguage?: string | null;
}

export function collectPreferredLanguages({
  extensionUiLanguage,
  navigatorLanguages,
  navigatorLanguage,
}: PreferredLanguageSources): string[] {
  const languages: string[] = [];
  const seen = new Set<string>();

  const addLanguage = (language: string | null | undefined) => {
    const normalized = language?.trim();
    if (!normalized) return;

    const key = normalized.toLowerCase();
    if (seen.has(key)) return;

    seen.add(key);
    languages.push(normalized);
  };

  addLanguage(extensionUiLanguage);
  navigatorLanguages?.forEach(addLanguage);
  addLanguage(navigatorLanguage);

  return languages;
}
