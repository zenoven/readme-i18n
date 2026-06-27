export interface WaitForElementOptions {
  timeoutMs: number;
  root?: ParentNode;
}

export function waitForElement<TElement extends Element>(
  selector: string,
  { timeoutMs, root = document }: WaitForElementOptions,
): Promise<TElement | null> {
  const existing = root.querySelector<TElement>(selector);
  if (existing) return Promise.resolve(existing);

  return new Promise((resolve) => {
    const observer = new MutationObserver(() => {
      const element = root.querySelector<TElement>(selector);
      if (!element) return;

      cleanup();
      resolve(element);
    });

    const timeout = window.setTimeout(() => {
      cleanup();
      resolve(null);
    }, timeoutMs);

    const cleanup = () => {
      window.clearTimeout(timeout);
      observer.disconnect();
    };

    observer.observe(document.documentElement, {
      childList: true,
      subtree: true,
    });
  });
}
