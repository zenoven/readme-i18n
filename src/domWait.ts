export interface WaitForElementOptions {
  timeoutMs: number;
  root?: ParentNode;
  signal?: AbortSignal;
}

export function waitForElement<TElement extends Element>(
  selector: string,
  { timeoutMs, root = document, signal }: WaitForElementOptions,
): Promise<TElement | null> {
  if (signal?.aborted) return Promise.resolve(null);

  const existing = root.querySelector<TElement>(selector);
  if (existing) return Promise.resolve(existing);

  return new Promise((resolve) => {
    let settled = false;

    const finish = (element: TElement | null) => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve(element);
    };

    const observer = new MutationObserver(() => {
      const element = root.querySelector<TElement>(selector);
      if (!element) return;

      finish(element);
    });

    const timeout = window.setTimeout(() => {
      finish(null);
    }, timeoutMs);

    const onAbort = () => finish(null);

    const cleanup = () => {
      window.clearTimeout(timeout);
      observer.disconnect();
      signal?.removeEventListener('abort', onAbort);
    };

    signal?.addEventListener('abort', onAbort, { once: true });

    const observedRoot =
      root instanceof Document ? root.documentElement : (root as Node);
    observer.observe(observedRoot, {
      childList: true,
      subtree: true,
    });
  });
}
