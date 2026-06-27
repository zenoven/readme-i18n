# README i18n Design

## Goal

Build a Chrome extension that improves GitHub repository README viewing by automatically replacing the displayed README with the best language-specific README for the user's browser language when a better match exists.

## Scaffold

Use WXT with React and TypeScript. WXT provides a stable Manifest V3 extension structure, content-script entrypoints, generated extension types, and a standard build pipeline. The project uses pnpm for deterministic installs.

## Runtime Behavior

The content script runs only on GitHub repository pages. It reads the owner and repository name from the URL, discovers README-like files from the repository root through GitHub's public contents API, and selects the best candidate for `navigator.languages`. If the currently rendered README is already the best match, the script exits without changing the page.

When a better README exists, the content script fetches GitHub's rendered HTML for that file by requesting the repository `blob` URL with the current branch, extracts the rendered README article, and swaps the current README body in place. This keeps GitHub's own Markdown rendering, code highlighting, anchors, and relative link handling.

## Matching Rules

README candidates are filenames such as `README.md`, `README.zh-CN.md`, `README.zh.md`, `README_ja.md`, and `README-ko-KR.md`. The selector normalizes separators and language casing, then ranks:

1. Exact browser locale match, such as `zh-CN`.
2. Base language match, such as browser `zh-Hans-CN` matching `zh`.
3. Generic default README as a fallback.

## Internationalization

The extension itself uses Chrome extension i18n files under `public/_locales`. Initial locales are English and Simplified Chinese, covering the extension name and description. WXT includes these assets in the built extension.

## Testing

Core README filename parsing and candidate selection are pure TypeScript functions tested with Vitest. Content-script DOM wiring stays thin and uses those tested functions. Project verification uses `pnpm test`, `pnpm compile`, and `pnpm build`.
