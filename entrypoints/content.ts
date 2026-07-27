import { applyLocalizedReadme } from '@/src/applyLocalizedReadme';
import { collectPreferredLanguages } from '@/src/languages';

export default defineContentScript({
  matches: ['https://github.com/*/*'],
  runAt: 'document_start',
  main(ctx) {
    let activeController: AbortController | null = null;
    let lastObservedHref = window.location.href;

    const run = () => {
      activeController?.abort();
      activeController = new AbortController();

      const startedHref = window.location.href;
      const preferredLanguages = collectPreferredLanguages({
        extensionUiLanguage: browser.i18n.getUILanguage(),
        navigatorLanguages: navigator.languages,
        navigatorLanguage: navigator.language,
      });

      void applyLocalizedReadme({
        startedHref,
        getCurrentHref: () => window.location.href,
        preferredLanguages,
        signal: activeController.signal,
      }).catch(() => {
        // Leave GitHub unchanged when network, API, rate limit, or DOM shape fails.
      });
    };

    const runAfterLocationChange = () => {
      const currentHref = window.location.href;
      if (currentHref === lastObservedHref) return;

      lastObservedHref = currentHref;
      run();
    };

    run();
    ctx.addEventListener(window, 'wxt:locationchange', runAfterLocationChange);
    ctx.setInterval(runAfterLocationChange, 500);
    ctx.signal.addEventListener('abort', () => activeController?.abort(), {
      once: true,
    });
  },
});
