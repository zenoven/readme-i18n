# GitHub Path Handling And Real-Browser Verification Plan

**Goal:** Fix repository-route ambiguity and broken relative links/assets after localized README replacement, prevent replacements on non-README GitHub pages, support GitHub SPA navigation safely, and prove the result with the production extension running in a real Chromium browser.

**Non-goal:** Recursively discover localized README files outside the repository root. That can be designed separately after the root behavior is reliable.

**Primary acceptance rule:** Passing unit tests is necessary but not sufficient. The work is not complete until the built `.output/chrome-mv3` extension passes deterministic Playwright E2E tests and a live GitHub smoke test.

## Confirmed Baseline Problems

1. `parseGitHubRepositoryLocation` treats every path after `/tree/` as a ref. For `/owner/repo/tree/main/src`, it produces `main/src` instead of ref `main` plus directory `src`.
2. Repository subpages such as `/owner/repo/issues/123` are accepted as repository locations. A matching `article.markdown-body` could be mistaken for a README.
3. The rendered Contents API response can retain relative URLs such as `href="CHANGELOG.md"` and `src="assets/logo.png"`.
4. The content script copies only `article.markdown-body.innerHTML` into the current document. It does not rewrite `href`, `src`, or `srcset`, so those relative URLs resolve against the current browser page instead of the selected README file.
5. The Blob-page fallback usually contains repository-aware URLs, but the Contents API is currently tried first, so the safer markup is normally not used.
6. The content script runs once and does not respond to GitHub HTML5-history navigation.
7. Existing tests cover simple repository and branch URLs, but not route rejection, ref/path ambiguity, relative assets, navigation races, or the built extension.

## Design Decisions

### 1. Model GitHub routes explicitly

Replace the permissive location parser with a route parser that accepts only:

- `/owner/repo` — repository Code root.
- `/owner/repo/tree/<tail...>` — unresolved tree route that must be resolved before use.

Reject `/issues`, `/pull`, `/blob`, `/actions`, `/settings`, and every other repository subpage before querying the DOM.

### 2. Resolve tree refs instead of guessing

For a tree tail such as `release/next/docs`, query the root Contents API with candidate refs from longest to shortest:

1. `release/next/docs`
2. `release/next`
3. `release`

The first candidate returning a valid root-directory array is the ref GitHub resolved. Remaining path segments are the directory path.

- Apply README replacement only when the remaining directory path is empty.
- Continue to a shorter candidate only on a definite `404`.
- On rate limit, network failure, `401`, `403`, or `5xx`, stop quietly and leave the page unchanged.
- Bound attempts by the number of URL segments and abort stale attempts after navigation.

This handles both slash-containing refs and ordinary subdirectories without assuming where the ref ends.

### 3. Prefer GitHub Blob-page markup

Fetch the selected file's `htmlUrl` first and extract its rendered `article.markdown-body`. GitHub's Blob page rewrites repository-relative links and image sources with repository/ref context.

Keep the rendered Contents API as a fallback. Before inserting fallback markup, normalize URL-bearing attributes using explicit repository context:

- Preserve fragment-only links such as `#installation`.
- Preserve safe absolute `http:` and `https:` URLs.
- Resolve relative anchor links against the selected README Blob URL.
- Resolve relative media URLs against the selected README directory and raw-content base.
- Handle `a[href]`, `img[src]`, `source[src]`, `source[srcset]`, `video[src]`, and `poster`.
- Normalize `.` and `..` path segments.
- Do not introduce or preserve executable URL schemes.

### 4. Make each navigation an isolated run

Use WXT's `wxt:locationchange` event to rerun the page check after GitHub SPA navigation.

Each run receives:

- A monotonically increasing run ID.
- An `AbortController`.
- The URL captured when the run started.

Before mutating the DOM, verify that the run is still current, the URL is unchanged, the article is still connected, and the page is still an eligible repository root. A newer navigation aborts the previous network requests and DOM wait.

### 5. Keep the content script thin

Move parsing, ref resolution, rendering, and DOM transformation into testable modules. `entrypoints/content.ts` should only:

1. Subscribe to initial load and WXT location changes.
2. Start/cancel a run.
3. Call the pure/network helpers.
4. Replace the confirmed README article.
5. Swallow operational failures and leave GitHub unchanged.

## Planned File Changes

- Modify `entrypoints/content.ts`
  - Add initial-run plus `wxt:locationchange` orchestration.
  - Add cancellation and stale-run checks.
  - Require a confirmed README container before replacement.
- Replace or refactor `src/githubPage.ts`
  - Strict route parsing.
  - Rendered article extraction only.
- Create `src/githubRepository.ts`
  - Fetch repository root files.
  - Resolve slash-containing refs and distinguish tree directories.
  - Return typed failure outcomes without throwing into the content script.
- Modify `src/renderedReadme.ts`
  - Blob-first fetching.
  - Contents API fallback.
  - Pass sufficient repository/ref/file context into fallback URL normalization.
- Create `src/readmeUrls.ts`
  - Rewrite relative links, media sources, and `srcset`.
- Modify `src/domWait.ts`
  - Accept an `AbortSignal`.
  - Disconnect observers and clear timers on abort.
- Add or expand unit tests beside every changed `src` module.
- Add `playwright.config.ts`.
- Add `e2e/fixtures.ts`.
- Add `e2e/github-fixture.ts` or equivalent deterministic network fixtures.
- Add `e2e/readme-paths.e2e.ts`.
- Add SPA navigation cases to `e2e/readme-paths.e2e.ts`.
- Add `e2e/live-github.e2e.ts`.
- Modify `package.json`
  - Add Playwright dependencies and scripts.
- Modify `.gitignore`
  - Ignore Playwright reports, traces, screenshots, and temporary profiles under `output/playwright/`.
- Modify `README.md`
  - Document the supported route scope and verification commands.

## Implementation Tasks

### Task 1: Establish red tests for known failures

- [ ] Add route tests proving that Issues, PRs, Blob pages, Actions, and repository subdirectories are rejected.
- [ ] Add a failing test for `/tree/main/src` being distinguished from ref `main/src`.
- [ ] Add failing HTML tests for relative links, images, `srcset`, fragments, absolute URLs, and `../` paths.
- [ ] Add an abort test for `waitForElement`.
- [ ] Run the focused tests and record that they fail for the expected reasons before implementation.

### Task 2: Implement strict route parsing

- [ ] Introduce a discriminated route type for repository root and unresolved tree routes.
- [ ] Reject non-Code routes based on structure, not a partial owner blacklist.
- [ ] Keep hostname validation exact.
- [ ] Add tests for URL-encoded names, trailing slashes, query strings, and fragments.
- [ ] Run the route test file until green.

### Task 3: Implement deterministic ref/path resolution

- [ ] Move root Contents fetching out of the content script.
- [ ] Attempt tree-tail ref candidates from longest to shortest.
- [ ] Stop only on a successful directory listing; distinguish `404` from terminal errors.
- [ ] Return the resolved ref, remaining directory path, and files together so they cannot drift apart.
- [ ] Abort superseded requests.
- [ ] Test simple refs, slash refs, directories, ambiguous names, rate limits, malformed payloads, and network errors.

### Task 4: Fix rendered README URL behavior

- [ ] Change fetching order to Blob page first.
- [ ] Extract only the selected Blob page's README article.
- [ ] Implement fallback URL normalization for rendered Contents API markup.
- [ ] Ensure path normalization is repository/ref aware.
- [ ] Reject unsafe schemes while preserving fragments and external HTTPS links.
- [ ] Add exact assertions for rewritten `href`, `src`, `srcset`, and `poster` values.
- [ ] Verify that Blob success performs no unnecessary API-render request.

### Task 5: Make DOM replacement route-safe and race-safe

- [ ] Require both an eligible route and a confirmed README filename/container.
- [ ] Mark the article with the selected file identity, not a generic boolean.
- [ ] Check run ID, captured URL, and `article.isConnected` immediately before mutation.
- [ ] Abort old waits and fetches after navigation.
- [ ] Ensure failures do not change the article or heading.
- [ ] Add Happy DOM tests for stale-run suppression and idempotence where practical.

### Task 6: Support GitHub SPA navigation

- [ ] Run once when the content script starts.
- [ ] Subscribe through `ctx.addEventListener(window, "wxt:locationchange", ...)`.
- [ ] On repository root → Issue navigation, cancel work and do not mutate the Issue.
- [ ] On Issue → repository root navigation, process the new README.
- [ ] On repository A → repository B navigation, never apply repository A's late response to repository B.
- [ ] Cover the final behavior in real-browser E2E tests.

### Task 7: Add production-extension Playwright E2E

- [ ] Add `@playwright/test` and Playwright Chromium.
- [ ] Build the extension before every E2E run; never test stale `.output`.
- [ ] Launch Playwright's bundled Chromium with a temporary persistent context and:
  - `--disable-extensions-except=.output/chrome-mv3`
  - `--load-extension=.output/chrome-mv3`
  - Chinese locale settings for localized-selection scenarios.
- [ ] Verify the MV3 service worker exists so the test proves the extension actually loaded.
- [ ] Intercept deterministic `github.com` and `api.github.com` fixture routes while keeping the page URL on the real GitHub origins, so manifest matching, content-script injection, DOM behavior, URL resolution, and browser requests are exercised.
- [ ] Store reports and failure artifacts under `output/playwright/`.

### Task 8: Run a live GitHub smoke test

Use `https://github.com/ant-design/ant-design` as the initial public canary because it currently exposes both `README.md` and `README-zh_CN.md` in the repository root and the Chinese README contains relative repository links.

- [ ] Run a browser without the extension and assert the baseline README is `README.md`.
- [ ] Run Playwright Chromium with the built extension and Chinese locale.
- [ ] Assert the displayed heading becomes `README-zh_CN.md`.
- [ ] Assert a unique Chinese README text is visible.
- [ ] Assert the relative changelog link resolves inside `/ant-design/ant-design/blob/.../CHANGELOG.zh-CN.md`, not `/ant-design/...` or another repository.
- [ ] Assert visible README images complete with `naturalWidth > 0`.
- [ ] Record console errors, failed network requests, a screenshot, and a trace on failure.
- [ ] Keep this as a separate `test:e2e:live` command because public content, GitHub markup, rate limits, and network availability can change.
- [ ] Do not report the fix as live-verified unless this command was actually run successfully.

### Task 9: Documentation and final regression pass

- [ ] Update README behavior and limitations.
- [ ] Document deterministic E2E and live smoke commands.
- [ ] Run every quality gate below.
- [ ] Review `git diff` for accidental generated files.
- [ ] Do not commit or push unless separately requested.

## Deterministic Real-Browser Acceptance Matrix

All rows below are exercised against the built MV3 extension. Test names are
kept in this table so changes to the suite can be reviewed against the original
acceptance scope.

| Scenario | Browser-level assertion | Playwright coverage |
|---|---|---|
| Repository root, exact locale | Localized README heading and unique body text appear | `loads the built production extension and preserves Blob-rewritten paths` |
| Base-language fallback | The correct base-language README appears | `falls back from an exact browser locale to a base-language README` |
| No matching locale | Original README DOM remains unchanged | `leaves the original README unchanged when no locale matches` |
| Relative anchor | Clicking opens the selected ref and README-relative file | `loads the built production extension and preserves Blob-rewritten paths` |
| Relative image | Browser requests the expected raw repository URL and image has nonzero dimensions | `loads the built production extension and preserves Blob-rewritten paths` |
| `../` link | Normalized target stays in the correct repository/ref | `normalizes fallback links and media without preserving unsafe URLs` |
| Fragment link | Fragment remains local and scroll target exists | `normalizes fallback links and media without preserving unsafe URLs` |
| External HTTPS link | URL is unchanged | `normalizes fallback links and media without preserving unsafe URLs` |
| Unsafe URL scheme | Attribute is removed or neutralized | `normalizes fallback links and media without preserving unsafe URLs` |
| Simple branch root | Correct ref's localized README is shown | `replaces the README at a simple branch root` |
| Slash-containing branch | Longest valid ref is selected | `resolves slash refs but refuses tree subdirectories` |
| Tree subdirectory | No replacement occurs | `resolves slash refs but refuses tree subdirectories` |
| Issue/PR/Blob page | Article and heading remain unchanged; no README render fetch occurs | `does not touch a … page or call the repository API` for Issue, PR, Blob, and Actions |
| API `403`/rate limit | Page stays unchanged and no visible error is injected | `leaves GitHub unchanged after a repository API …` for `403`, `429`, `5xx`, network failure, and malformed payload |
| Blob render failure | API fallback is normalized and applied | `normalizes relative paths when the Blob page falls back to the API` |
| SPA repository → Issue | In-flight work is cancelled; Issue content remains intact | `aborts a late README response after SPA navigation` |
| SPA Issue → repository | New repository README is processed | `reacts to SPA navigation and leaves non-target pages intact` |
| Rapid repository A → B | Late response from A cannot modify B | `never applies repository A after rapid SPA navigation to repository B` |
| Repeated location event | Replacement is idempotent | `is idempotent when the same location event is repeated` |

## Live GitHub Matrix

Live smoke tests are intentionally separate from deterministic E2E. They run
with one worker and fail when an expected upstream README contract changes;
they do not silently skip or weaken assertions.

| Repository | Locale | Expected file | Contract represented |
|---|---|---|---|
| `ant-design/ant-design` | `zh-CN` | `README-zh_CN.md` | underscore region suffix, relative changelog, decoded image |
| `vuejs/composition-api` | `zh-CN` | `README.zh-CN.md` | dotted exact locale |
| `jaywcjlove/awesome-mac` | `zh-CN` | `README-zh.md` | base-language fallback and `master` branch |
| `521xueweihan/HelloGitHub` | `en-US` | `README_en.md` | English selection from a Chinese default README |

Every live case records the baseline README, selected file URL, unique
localized text, resolved repository-relative link, locale, extension ID,
Chromium version, contract response failures, ambient GitHub request failures,
and a screenshot. The selected file, localized content, link, and decoded-image
assertions remain the pass/fail gate. Blob or API failures remain visible in
the evidence, while a successful documented fallback is allowed to pass;
unrelated GitHub UI requests are recorded separately.

## Playwright Evidence Requirements

A green E2E result must prove all of the following:

1. The production WXT build completed immediately before the test.
2. Playwright launched bundled Chromium with the unpacked MV3 extension.
3. The extension service worker was observed.
4. The content script changed the real browser DOM, not a directly imported helper.
5. Expected resource URLs were observed in browser network events.
6. At least one image was decoded by Chromium (`complete === true` and `naturalWidth > 0`).
7. Link behavior was validated through a browser click or exact resolved DOM URL.
8. Non-target GitHub routes remained unchanged.
9. Screenshots and traces are retained for failures.

## Commands And Quality Gates

Planned scripts:

```json
{
  "test": "vitest",
  "test:unit": "vitest --run",
  "test:e2e": "pnpm build && playwright test --grep-invert @live",
  "test:e2e:headed": "pnpm build && playwright test --grep-invert @live --headed",
  "test:e2e:live": "pnpm build && playwright test --grep @live"
}
```

Required local setup:

```bash
pnpm install
pnpm exec playwright install chromium
```

Required completion gate:

```bash
pnpm test:unit
pnpm compile
pnpm build
pnpm test:e2e
pnpm test:e2e:live
```

Before pushing, repeat the project-required checks:

```bash
pnpm test
pnpm compile
pnpm build
```

## Definition Of Done

The fix is complete only when:

- All unit, type-check, build, deterministic E2E, and live smoke commands exit successfully.
- The deterministic matrix covers every known path regression.
- The live smoke test confirms the current GitHub DOM/API contract.
- Test output explicitly records the built extension path, Chromium version, tested GitHub URL, selected README, resolved link URL, and image load result.
- No Issue, PR, Blob, or tree-subdirectory content can be replaced.
- Network/rate-limit/DOM failures remain silent and leave the page unchanged.
- No generated browser profiles, reports, traces, or screenshots are accidentally committed.
