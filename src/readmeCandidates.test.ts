import { describe, expect, it } from 'vitest';
import {
  discoverReadmeCandidates,
  selectReadmeReplacement,
} from './readmeCandidates';

describe('discoverReadmeCandidates', () => {
  it('recognizes default and localized README filenames', () => {
    const candidates = discoverReadmeCandidates([
      { name: 'README.md', path: 'README.md', htmlUrl: 'default' },
      { name: 'README.zh-CN.md', path: 'README.zh-CN.md', htmlUrl: 'zh-cn' },
      { name: 'README_ja.md', path: 'README_ja.md', htmlUrl: 'ja' },
      { name: 'README.es.markdown', path: 'README.es.markdown', htmlUrl: 'es' },
      { name: 'README-notes.md', path: 'README-notes.md', htmlUrl: 'notes' },
    ]);

    expect(candidates).toEqual([
      {
        name: 'README.md',
        path: 'README.md',
        htmlUrl: 'default',
        locale: null,
        isDefault: true,
      },
      {
        name: 'README.zh-CN.md',
        path: 'README.zh-CN.md',
        htmlUrl: 'zh-cn',
        locale: 'zh-CN',
        isDefault: false,
      },
      {
        name: 'README_ja.md',
        path: 'README_ja.md',
        htmlUrl: 'ja',
        locale: 'ja',
        isDefault: false,
      },
      {
        name: 'README.es.markdown',
        path: 'README.es.markdown',
        htmlUrl: 'es',
        locale: 'es',
        isDefault: false,
      },
    ]);
  });
});

describe('selectReadmeReplacement', () => {
  const files = [
    { name: 'README.md', path: 'README.md', htmlUrl: 'default' },
    { name: 'README.zh.md', path: 'README.zh.md', htmlUrl: 'zh' },
    { name: 'README.zh-CN.md', path: 'README.zh-CN.md', htmlUrl: 'zh-cn' },
    { name: 'README.ja.md', path: 'README.ja.md', htmlUrl: 'ja' },
  ];

  it('prefers an exact browser locale over a base language match', () => {
    const selected = selectReadmeReplacement({
      files,
      currentReadmeName: 'README.md',
      browserLanguages: ['zh-CN', 'en-US'],
    });

    expect(selected?.name).toBe('README.zh-CN.md');
  });

  it('falls back to a base language match when exact locale is unavailable', () => {
    const selected = selectReadmeReplacement({
      files: files.filter((file) => file.name !== 'README.zh-CN.md'),
      currentReadmeName: 'README.md',
      browserLanguages: ['zh-Hans-CN', 'en-US'],
    });

    expect(selected?.name).toBe('README.zh.md');
  });

  it('does not replace when the current README is already the best candidate', () => {
    const selected = selectReadmeReplacement({
      files,
      currentReadmeName: 'README.zh-CN.md',
      browserLanguages: ['zh-CN', 'en-US'],
    });

    expect(selected).toBeNull();
  });

  it('does not replace when no localized README matches the browser', () => {
    const selected = selectReadmeReplacement({
      files,
      currentReadmeName: 'README.md',
      browserLanguages: ['fr-FR', 'en-US'],
    });

    expect(selected).toBeNull();
  });
});
