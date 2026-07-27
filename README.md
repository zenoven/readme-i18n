# README i18n

README i18n is a Chrome extension that improves GitHub repository pages. When a repository has multiple localized README files, the extension chooses the closest match for the browser language and replaces the currently rendered README with that version.

## Stack

- WXT
- React
- TypeScript
- Vitest
- pnpm

## Development

Install dependencies:

```bash
pnpm install
```

Run tests:

```bash
pnpm test:unit
```

Type-check:

```bash
pnpm compile
```

Build the Chrome extension:

```bash
pnpm build
```

Run a development extension build:

```bash
pnpm dev
```

Load the generated extension from `.output/chrome-mv3` in Chrome's extension page.

Install Playwright's Chromium build once, then run the production-extension
browser tests:

```bash
pnpm exec playwright install chromium
pnpm test:e2e
```

Run the separate live GitHub smoke test:

```bash
pnpm test:e2e:live
```

## Behavior

The content script runs on GitHub repository Code roots. It detects README-like
files in the repository root, compares their locale suffixes with the extension
UI and browser languages, and fetches GitHub's rendered HTML for the best
matching README when replacement is useful.

Repository roots and branch roots are supported. Tree subdirectories, Issues,
Pull Requests, Blob pages, and other repository routes are ignored. Branch
names containing `/` are resolved against GitHub rather than guessed from URL
segments.

The selected Blob page is preferred so GitHub can preserve repository-aware
links and media paths. If the rendered Contents API is needed as a fallback,
relative links, images, sources, `srcset`, and video posters are normalized
before insertion. GitHub SPA navigation cancels stale work before starting a
new page run.

If GitHub's API or page markup is unavailable, the extension exits quietly and leaves the page unchanged.

The deterministic E2E suite builds and loads `.output/chrome-mv3` into
Playwright Chromium. It verifies actual content-script injection, decoded
images, resolved links, route exclusions, slash-containing branches, API
fallback, SPA navigation, and stale-response cancellation. The live smoke test
uses `ant-design/ant-design` to detect changes in GitHub's current DOM and API
behavior.
