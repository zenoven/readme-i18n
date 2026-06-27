# AGENTS.md

## Project

README i18n is a WXT React Chrome extension. Its main behavior lives in the GitHub content script, while README language parsing and selection live in pure TypeScript utilities.

## Commands

- Install: `pnpm install`
- Test: `pnpm test`
- Type-check: `pnpm compile`
- Build: `pnpm build`
- Development extension: `pnpm dev`

## Expectations

- Keep core matching logic in `src/` and covered by Vitest.
- Keep content scripts thin and resilient to GitHub DOM changes.
- Do not throw visible errors into GitHub pages; fail quietly and leave the page unchanged.
- Use Chrome extension i18n files under `public/_locales` for extension-facing strings.
- Before pushing, run `pnpm test`, `pnpm compile`, and `pnpm build`.

## Loading Locally

After `pnpm build`, load `.output/chrome-mv3` from `chrome://extensions` with Developer Mode enabled.
