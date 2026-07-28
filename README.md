<p align="center">
  <img src="./public/icon/128.png" width="96" height="96" alt="README i18n logo" />
</p>

<h1 align="center">README i18n</h1>

<p align="center">
  A Chrome extension that automatically opens the README matching your browser language on GitHub.
</p>

<p align="center">
  Zero clicks. No repository changes. Just the right README.
</p>

## See it in action

When a repository provides a localized README, README i18n replaces the
rendered default README with the closest language match.

![Side-by-side comparison showing README i18n automatically changing the Ant Design README from English to Chinese for a zh-CN browser](./docs/assets/readme-i18n-comparison.png)

<sub>
  Before: <code>README.md</code> in English. After:
  <code>README-zh_CN.md</code> selected automatically for
  <code>zh-CN</code>. Live capture from
  <a href="https://github.com/ant-design/ant-design">ant-design/ant-design</a>
  using the production extension build.
</sub>

## Why README i18n?

Many open-source projects keep translations next to their default README:

```text
README.md
README.zh-CN.md
README.ja.md
README_ko-KR.md
```

Readers normally have to notice a language link and switch files manually.
README i18n detects those translations, compares them with the browser's
preferred languages, and displays the best match directly on the repository
page.

The extension changes only the rendered page in your browser. It does not
modify the repository, commit files, or change the URL you are visiting.

## Highlights

- **Automatic language matching** — exact locale matches are preferred, with
  base-language fallback such as `zh-CN` → `zh`.
- **Flexible README naming** — recognizes locale suffixes separated by `.`,
  `_`, or `-`, including `README.zh-CN.md`, `README_zh_CN.md`, and
  `README-ja.md`.
- **Multiple README formats** — supports `.md`, `.markdown`, `.mdx`, `.rst`,
  `.txt`, `.adoc`, and `.asciidoc`.
- **Repository-aware rendering** — prefers GitHub's rendered Blob page and
  falls back to the rendered Contents API when necessary.
- **Working links and media** — normalizes relative links, images, `srcset`,
  video sources, and posters after replacement.
- **Branch-safe routing** — supports repository roots and branch roots,
  including branch names containing `/`.
- **SPA-aware behavior** — reacts to GitHub client-side navigation and cancels
  stale requests before they can update the wrong page.
- **Quiet failure mode** — if GitHub markup, networking, or API access is
  unavailable, the original page is left untouched.

## How it works

1. The content script runs on GitHub repository pages.
2. It combines the extension UI language with `navigator.languages`.
3. It reads the repository root and discovers localized README candidates.
4. Candidates are ranked by exact locale and base-language matches.
5. The best README is fetched as GitHub-rendered HTML.
6. Repository-relative links and media URLs are normalized before the current
   README is replaced.

For example, a browser preference list of `zh-CN`, `zh`, `en-US` ranks
`README.zh-CN.md` above `README.zh.md`, while an unrelated
`README.ja.md` is ignored.

## Supported pages

| GitHub route | Behavior |
| --- | --- |
| `/owner/repository` | Supported |
| `/owner/repository/tree/branch` | Supported |
| Branch names containing `/` | Supported |
| `/tree/branch/subdirectory` | Left unchanged |
| Issues, pull requests, blobs, actions, and other repository views | Left unchanged |

Localized README files are discovered from the repository root. If the page is
already showing the best matching README, no replacement is performed.

## Install locally

Requirements:

- Node.js
- pnpm
- Google Chrome

Install dependencies and build the production extension:

```bash
pnpm install
pnpm build
```

Then open `chrome://extensions`:

1. Enable **Developer mode**.
2. Select **Load unpacked**.
3. Choose `.output/chrome-mv3`.
4. Open a GitHub repository that contains a README matching your browser
   language.

The extension works automatically; there is no language picker or repository
configuration.

## Permissions and privacy

README i18n requests no general Chrome extension permissions. Its host access
is limited to:

```text
https://github.com/*
https://api.github.com/*
```

The extension has no analytics service and no external backend. It reads the
current GitHub page, requests repository content from GitHub, and updates the
README element locally in the browser.

## Development

Install dependencies:

```bash
pnpm install
```

Start a development build:

```bash
pnpm dev
```

Run the unit tests:

```bash
pnpm test:unit
```

Type-check and build:

```bash
pnpm compile
pnpm build
```

## Browser verification

Install Playwright's Chromium build once:

```bash
pnpm exec playwright install chromium
```

Build and run the deterministic production-extension browser suite:

```bash
pnpm test:e2e
```

Run the separate live GitHub smoke test:

```bash
pnpm test:e2e:live
```

The browser suite loads the unpacked production extension from
`.output/chrome-mv3`. It verifies content-script injection, language
replacement and fallback, route exclusions, simple and slash-containing
branches, URL normalization and safety, quiet API failure, GitHub SPA
navigation, cross-repository races, and repeated-event idempotence.

The deterministic suite uses intercepted GitHub and API responses while
keeping the browser on the real `github.com` origins. This makes every known
regression reproducible without depending on public repository state.

The separate live suite currently verifies four public repositories:

| Repository | Browser locale | Expected README |
| --- | --- | --- |
| `ant-design/ant-design` | `zh-CN` | `README-zh_CN.md` |
| `vuejs/composition-api` | `zh-CN` | `README.zh-CN.md` |
| `jaywcjlove/awesome-mac` | `zh-CN` | `README-zh.md` |
| `521xueweihan/HelloGitHub` | `en-US` | `README_en.md` |

Each live case first checks the default README without the extension, then
loads the production build and records the selected file, unique localized
text, a repository-relative link, browser version, extension ID, failed
requests, and a screenshot. Public repository changes and GitHub rate limits
can make this suite fail independently of deterministic tests; contract
failures are reported rather than skipped.

To rerun one live repository after building, filter by its table name:

```bash
pnpm build
pnpm exec playwright test e2e/live-github.e2e.ts --grep "awesome-mac"
```

## Project structure

```text
entrypoints/
  content.ts          GitHub page lifecycle and navigation handling
  popup/              Extension popup
src/
  languages.ts        Browser language collection
  readmeCandidates.ts README discovery and locale ranking
  githubPage.ts       GitHub route and rendered HTML parsing
  githubRepository.ts Repository root and branch resolution
  renderedReadme.ts   Rendered README fetching
  readmeUrls.ts       Link and media normalization
  applyLocalizedReadme.ts
                      Replacement orchestration
e2e/                  Production-extension browser tests
```

Core matching and routing behavior lives in pure TypeScript modules under
`src/`; the content script stays small and fails quietly when GitHub changes.
