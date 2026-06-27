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
pnpm test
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

## Behavior

The content script runs on GitHub repository pages. It detects README-like files in the repository root, compares their locale suffixes with `navigator.languages`, and fetches GitHub's rendered HTML for the best matching README when replacement is useful.

If GitHub's API or page markup is unavailable, the extension exits quietly and leaves the page unchanged.
