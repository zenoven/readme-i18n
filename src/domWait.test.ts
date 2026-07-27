// @vitest-environment happy-dom

import { describe, expect, it } from 'vitest';
import { waitForElement } from './domWait';

describe('waitForElement', () => {
  it('returns an existing element immediately', async () => {
    document.body.innerHTML = '<article class="markdown-body"></article>';

    const element = await waitForElement<HTMLElement>('article.markdown-body', {
      timeoutMs: 50,
    });

    expect(element).toBeInstanceOf(HTMLElement);
  });

  it('waits for an element inserted later', async () => {
    document.body.innerHTML = '<main></main>';
    const promise = waitForElement<HTMLElement>('article.markdown-body', {
      timeoutMs: 200,
    });

    setTimeout(() => {
      document.querySelector('main')?.insertAdjacentHTML(
        'beforeend',
        '<article class="markdown-body"></article>',
      );
    }, 10);

    const element = await promise;

    expect(element?.matches('article.markdown-body')).toBe(true);
  });

  it('returns null when the element does not appear before timeout', async () => {
    document.body.innerHTML = '<main></main>';

    await expect(
      waitForElement<HTMLElement>('article.markdown-body', { timeoutMs: 10 }),
    ).resolves.toBeNull();
  });

  it('returns null and stops waiting when aborted', async () => {
    document.body.innerHTML = '<main></main>';
    const controller = new AbortController();
    const promise = waitForElement<HTMLElement>('article.markdown-body', {
      timeoutMs: 1000,
      signal: controller.signal,
    });

    controller.abort();

    await expect(promise).resolves.toBeNull();
  });
});
