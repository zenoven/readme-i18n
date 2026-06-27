import { describe, expect, it } from 'vitest';

import { collectPreferredLanguages } from './languages';

describe('collectPreferredLanguages', () => {
  it('prefers the Chrome extension UI language before navigator languages', () => {
    expect(
      collectPreferredLanguages({
        extensionUiLanguage: 'zh-CN',
        navigatorLanguages: ['en-US', 'en'],
        navigatorLanguage: 'en-US',
      }),
    ).toEqual(['zh-CN', 'en-US', 'en']);
  });

  it('deduplicates and ignores empty language values', () => {
    expect(
      collectPreferredLanguages({
        extensionUiLanguage: ' ',
        navigatorLanguages: ['en-US', 'EN-us', '', 'zh'],
        navigatorLanguage: 'zh',
      }),
    ).toEqual(['en-US', 'zh']);
  });
});
