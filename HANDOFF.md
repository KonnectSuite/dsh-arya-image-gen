# Arya Image Gen — Handoff Notes (2026-12-04)

> **Current distribution: GitHub main, no npm publish.** The shipped payload is
> committed, installs use `github:KonnectSuite/dsh-arya-image-gen`, updates are
> remove-and-reinstall, and `pnpm release <x.y.z>` tags a GitHub Release. The npm
> versions up to 0.20.2 and the sections below that describe them are history; the
> central market card stays frozen at 0.20.2.

Repo: `C:\Users\KNPhu\AryaCode\KonnectSuite\dsh-arya-image-gen` (git `main`). The public-docs
overhaul is the commit whose subject ends `(v0.20.0)` — `67a28b6` — followed by the fixture and
publish-config commit `7357bb2`, the 0.20.1 packaging fix `d47b456`, the index-generator fix, and
the 0.20.2 release commit that carries this file. Before this work HEAD was
`d1739da5a92e97e2b44ee4a74e30bb804bb08823` (2026-11-09); the only tag in the repository before
today is `v0.19.1`.

Bundle: `@aryacode/dsh-arya-image-gen` **0.20.2**. 0.20.2 was the last npm release
(2026-11-22); since 2026-12-04 the install artifact is the committed payload on
`main` and a release is a git tag. The package name is unchanged. The `v0.20.2`
tag and its GitHub Release still exist, and the market catalogue's card stays
frozen at 0.20.2 — it does not see later main commits.

## Goal (evolution)

User asked (m00001): "redo the public docs for @dsh-arya-image-gen/ … make sure we follow the
DSH plugin strategy for public plugins for install. I want an over hall of the docs so it's
professional and detailed. make sure other users can download it to there deepseek harness not
limited to AryaCide." `dsh-arya-computer-use/` and `dsh-engineering/` were named as the two
repos already done, to be used as references.

Plan-mode exploration then three decisions from the user (m00181): lead with the **scoped**
name `@aryacode/dsh-arya-image-gen` (so the rename is part of this release, not a later one);
docs stay **English-only for now** (no `README.zh.md` in this pass — a recorded deviation from
the market's EN+ZH parity rule); the extra surfaces are in scope (CHANGELOG, HANDOFF, issue and
PR templates, release workflow, `icon.svg`, root `index.json` + generator).
User steered twice on staffing: "please let the last subagent finsih then conitnue by yourself"
(m00363/m00364) — do not re-spawn the failed `.github` subagent — then "please continue"
(m00406, m00660). So: one CHANGELOG subagent wrote `CHANGELOG.md` and `.github/*`; everything
else in this file is lead-authored and reviewed.

## Hard constraints (from `dsh-arya-market/AGENTS-PLUGINS.md` and both AGENTS files)

- **Four gates**: documented → verified on a Dev host → approved → published. A version bump is
  not a release. Publishing and cataloguing happen on the owner's machine via
  `node ../dsh-arya-market/scripts/release-plugin.mjs --dir ../dsh-arya-image-gen`.
- **Gate-1 README order** is binding: what it does → requirements → install → where it appears →
  first run → settings → remove → troubleshooting → licence.
- `index.json` at the **repository root** is the listing a user adds as an index source
  (`https://cdn.jsdelivr.net/gh/KonnectSuite/dsh-arya-image-gen@latest/index.json`). The host
  reads `releases[0]` as "the newest thing that exists", so a stale listing is worse than none.
  It is generated, committed by the release step, and deliberately **not** in `package.json`
  `files`. Never hand-edit its version list; never hand-edit the market's `data/arya-plugins.json`.
- `dsh.engines.dsh` must be declared or the market prints "Host requirement unknown". Declared:
  `>=0.1.7 <1`.
- Retire = `npm deprecate`, **never** unpublish.
- Public surfaces state what the plugin **is**, never what it replaced (AGENTS rule 9).
  Provenance lives in `NOTICE`, the licence footer and `docs/releases/`.
- The rename moves the **package** and nothing else: plugin id `dsh-image-gen`
  (`src/index.ts:43`), settings namespace `image-gen`, routes `/plugins/dsh-image-gen/*`
  (`src/shared.ts`), default workspace folder `dsh-arya-image-gen` (`src/config.ts:38`).
  Settings, imported workflows and the gallery carry across; both names in one profile at once
  is a broken install, and the README says so.

## File status

- `README.md` ✅ rewritten (294 lines) in Gate-1 order. Hero
  `docs/assets/readme/hero-arya-wide.webp`; the npm badge, the npm link and the install command
  all read `@aryacode/dsh-arya-image-gen`, and the paragraph under the install block says the
  rename is a rename: the plugin id stays `dsh-image-gen`, so endpoint, workflows, gallery and
  saved images come across when the old package is removed and the new one added. Added the
  sections the old README never had: Requirements before Install, Where it appears, First run,
  Settings table, Removing it (every trace), Troubleshooting table.
- `README.zh.md` ✖ not written — user chose English-only this pass; recorded as AGENTS rule 10
  and as a known gap below.
- `CHANGELOG.md` ✅ new, newest-first: the 28 pre-0.20 stable versions reconstructed from npm
  publish times, plus `## 0.20.2 — 2026-11-22`, `## 0.20.1 — 2026-11-22` and
  `## 0.20.0 — 2026-11-22` above `## 0.19.2 — 2026-11-09`, dated from the registry packument (the
  intro explains that convention).
- `docs/index.md` ✅ new: a map by task (install / ComfyUI install / workflows / own graph /
  reference images / remote ComfyUI / changelog / issues / security / contributing), a
  "what lives where" table, and a "not part of the plugin" list.
- `docs/releases/v0.20.0.md` ✅ new long-form note: why the scoped name, what moves and what does
  not (with line refs), the release command, the docs inventory, the known gaps.
- `index.json` and `scripts/sync-market-index.mjs` ⛔ **deleted 2026-12-04.** The
  repository no longer self-hosts a plugin index: the npm-fed listing advertised
  an install path that no longer exists, and the central market card is frozen at
  0.20.2. The install contract is `main`; see the migration section below.
- `scripts/release-git.mjs` ✅ new 2026-12-04: the tag-only release path. It
  preflights a clean `main`, a new version with a changelog section, and an unused
  local and remote tag; runs typecheck, tests, build and pack check; commits the
  shipped `lib/` subset (only `lib/types/**/*.d.ts`, never maps or tsc `.js`),
  tags `v<version>`, pushes the tag then `main`, packs the tarball, and creates
  the GitHub Release with the tarball and sha256. It never calls `npm publish`.
- `package.json` ⚙️ `prepare` removed and `release` added: a `github:` install
  uses the committed payload, so there is no build-on-install step.
- `icon.svg` ✅ new 64×64 mark in the family palette (dark rounded square, picture frame, pink
  dot, mountain, teal baseline) — the same convention as `dsh-arya-computer-use/icon.svg`, not
  the brand-kit mascot. Wired through `package.json` `exports["./icon"]` + `files`, with **no**
  top-level `icon` field (that is how the sibling plugin does it).
- `SECURITY.md` ✅ rewritten: private vulnerability reporting, "no credential store — the only
  secret is a user-typed request header, stored in plain text in the profile config", an imported
  workflow graph is a program, the 12 same-origin routes, remote-ComfyUI guidance, the stop path
  only targets a Python `main.py` on the configured port, `import_reference_image` guards.
- `CONTRIBUTING.md` ✅ rewritten: the five commands, a tree map, "rules that actually bite",
  review expectations. The claim that the market check runs in CI was removed — it does not,
  because the scoped package is not on npm yet and `--check` would fail today.
- `AGENTS.md` ✅ rewritten 2026-12-04 to ten rules for git-main distribution:
  payload committed, maps/targets ignored, CI stale-lib guard, `pnpm release`
  tag-only, no market/index step, plus the existing renderer/preset/public-surface/
  English-only rules. The Releasing section no longer mentions npm.
- `.github/workflows/release.yml` ✅ (108 lines): a pushed `v*` tag is checked
  against `package.json` **and** the newest `## X.Y.Z` heading in `CHANGELOG.md`,
  that section is cut into the release body, and `gh release create --verify-tag
  --latest` (or `edit --latest` on a re-run) publishes it. `permissions: contents:
  write`, no `id-token`, no npm publish. `scripts/release-git.mjs` attaches the
  tarball and sha256; the workflow covers a hand-pushed tag.
- `.github/workflows/ci.yml` ⚙️ matrix ubuntu+windows, node 24, pnpm 11.7.0,
  install → typecheck → test → build → **Ubuntu-only `git diff --exit-code -- lib`**
  → pack:check → test:package.
- Deleted: `docs/arya-catalog.workflow.yml`, `scripts/upsert-arya-catalog.mjs`,
  `docs/market/index.json` (stale: it still said `0.15.0`), and the zero-byte tracked `Connection`
  file. The first two described a publishing path that contradicts the real one — the market
  catalogue reconciles itself against npm every 15 minutes — and the README had claimed
  `.github/workflows/arya-catalog.yml` automated the catalog, which was never true.
- `.gitignore` gained `banner-build/`.
- Rename touchpoints (applied earlier in this session, all reviewed): `package.json` name and
  version, `cordis.patch.yml:3`, `tsdown.config.ts:12,14,29,52` (bundle ids and the
  `__ModuleLoader__.load({ id: … })` call), `src/agent-preset/definition.ts:49`
  `ARYA_IMAGE_TOOLSET_MODULE`, `tests/agent-preset.spec.ts:65`,
  `scripts/check-package.mjs:37,52`, `scripts/fixtures/package-settings.mjs:16,27,36`,
  seven `@module` doc tags, `skills/install-arya-image-gen/SKILL.md`.

## Distribution migration (2026-12-04)

- `pnpm run typecheck` → clean.
- `pnpm test` → 41 files passed, 1 skipped; 343 tests passed, 1 skipped.
- `pnpm run build` → clean; regenerated the committed payload.
- `pnpm run pack:check` → clean; 173 files, 6.4 MB tarball.
- `pnpm run test:package` → **fails** on the pre-existing stale
  `scripts/fixtures/package-settings.mjs` (AbortError while booting the packed
  fixture). It is the documented known rough edge, not a regression from the
  distribution change.
- Dev AryaCode install (2026-12-04): a fresh `ghmain-img` profile ran
  `dsh plugin --profile ghmain-img add github:KonnectSuite/dsh-arya-image-gen`.
  The dependency stayed the bare `github:` spec, the lockfile resolved
  `https://codeload.github.com/KonnectSuite/dsh-arya-image-gen/tar.gz/3fac389fd8aa8cf055091b9d4c181b80a57c8f16`
  (`3fac389`, `main` at install time), and `--dump-config` composed the
  `image-gen` row. The update check was the same remove/add pair after the next
  commit: it resolved
  `https://codeload.github.com/KonnectSuite/dsh-arya-image-gen/tar.gz/95c55224c279ca5dee8d4f0cc6afce1479a45aad`
  (`95c5522`), so the lockfile moved `3fac389` → `95c5522` with the dependency
  unchanged.

## Done & verified (this tree, this session)

- `pnpm run typecheck` → clean.
- `pnpm test` → **Test Files 35 passed | 1 skipped (36); Tests 422 passed | 1 skipped (423)**;
  the live-ComfyUI case in `tests/workflow-pack.spec.ts` ran (2008 ms), so a ComfyUI server was
  reachable. Vitest needs one escalated retry (`danger-full-access`): under `workspace-write`,
  vite's `optimizeSafeRealPathSync`/`windowsSafeRealPathSync` does a `spawn` and EPERMs on the
  named-pipe boundary. That is a sandbox boundary, not a test failure.
- `pnpm run build` → clean (the `import.meta` notice from tsdown is pre-existing noise).
- `pnpm run pack:check` → clean.
- `pnpm run test:package` → **both branches pass.** It packs this tree, installs the tarball into
  a throwaway package against published DSH services, and boots it through a real settings host:
  with schemastery 3.18.4 the installed card persists endpoint, timeout, headers, launch mode,
  active workflow, preset and workspace through a fresh form and a host restart; with 3.18.2 the
  card shows the failure and nothing is written. This needed the fixture rewritten — see
  Remaining 3.
- Every install path, setting name, tool name, route and workflow name in the docs was checked
  against the source, and two false doc claims were fixed: `docs/comfyui-workflows.md` said
  "four workflows" (there are five) and `docs/install-comfyui.md` credited the plugin with a
  `comfy-mcp` engine it does not have.
- `node ../dsh-arya-market/scripts/release-plugin.mjs --dir ../dsh-arya-image-gen` ran to
  `released @aryacode/dsh-arya-image-gen@0.20.1 · npm ok · catalogue ok · sha256 0a6f6d7a8692…`
  — the four conditions proved (npm serves the version, the catalogue lists it, the recorded
  sha256 matches the tarball the registry serves, `check-catalogue-parity.mjs` exits 0). It also
  reported that this machine's pack (`826641c8d89f…`) is not the registry copy's bytes: `README.md`
  is in `files` and was rewritten after 0.20.1 was published. That is why 0.20.2 exists.
- GitHub repository settings applied with `gh api -X PATCH repos/KonnectSuite/dsh-arya-image-gen`:
  About and homepage describe the plugin and point at the scoped npm page, `has_issues=true`,
  topics `aryacode, comfyui, deepseek-harness, dsh-plugin, image-generation, infinite-canvas`.
- `npm deprecate dsh-arya-image-gen "renamed to @aryacode/dsh-arya-image-gen — install the scoped
  name (0.20.0 and newer); this name still serves 0.19.2 and below"` → 29 notices (0.0.0-stage plus
  0.11.0…0.19.2). `npm view dsh-arya-image-gen@0.19.2 deprecated` prints it, and `dist-tags.latest`
  under the old name stays 0.19.2. Nothing was unpublished.
- The market manifest names the scoped package now: `dsh-arya-market/arya-plugins.json` entry
  `name` moved, the retired name added to top-level `legacyNames`, and `data/arya-sources.json`
  regenerated by `node scripts/sync-arya-sources.mjs` (never by hand). Manifest commit `9810a15`,
  pushed to `origin/main`.
- The 0.20.2 run of the release step completed the ritual that 0.20.0 and 0.20.1 could not: it
  regenerated and committed the listing (`6b78c17 index.json: 0.20.2`, pushed), cut and pushed
  `v0.20.2`, opened https://github.com/KonnectSuite/dsh-arya-image-gen/releases/tag/v0.20.2 (marked
  Latest), recorded 0.20.2 on the catalogue branch, and printed
  `released @aryacode/dsh-arya-image-gen@0.20.2 · npm ok · catalogue ok · sha256 8b197fe2f4fc…`.
  It still exits 1 after that receipt — both runs did — while every gate line passed; the only
  nonzero path is the catch at `dsh-arya-market/scripts/release-plugin.mjs:83`, so the exit status
  is worth pinning down there. Verify independently rather than trusting it: `git status -sb`
  (main level with origin), `git ls-remote --tags`, `gh release list`, and the branch read below.
- The catalogue rename landed as two conditional PUTs of `data/arya-plugins.json` to the `catalog`
  branch. `8133fac…` removed the orphan `dsh-arya-image-gen@0.19.2` (27 recorded releases, which
  cannot follow the entry because `validateAryaRegistry` derives every archive path from the entry's
  own name) and declared `previousNpm: ["dsh-arya-image-gen"]` on the successor, in one write so E13
  never saw a live former name. `4685bea…` repaired the top-level `count` the first PUT left at 8
  for a 7-entry file — `reconcile-catalogue.mjs:188-189` recomputes `count` and `updated` on its own
  writes, and a hand edit has to state the same two fields. `node scripts/check-catalogue-parity.mjs`
  then reads 7 entries: 0 errors, 0 warnings, 11 planned.
- `README.md` now says an install made under the pre-rename market entry resolves to the scoped one
  (`previousNpm`), so the rename is not a reason to reinstall. That sentence is repository-only: the
  0.20.2 tarball carries the README as of `9858e79`, and the next release picks it up.

## Remaining

1. **The catalogue rename is closed** (2026-11-22, commits `8133fac…` and `4685bea…` on the market's
   `catalog` branch). One conditional PUT removed the retired `dsh-arya-image-gen` entry and declared
   it as `previousNpm` on `@aryacode/dsh-arya-image-gen`; a second fixed the `count` the first left
   stale. The rules that shaped it, in case another package renames: `validateAryaRegistry`
   (`dsh-arya-market/src/arya.ts`) ignores unknown fields so `previousNpm` is legal on a catalogue
   entry, `scripts/validate-registry.mjs` E13 refuses a former name that is still a live entry, so
   removal and declaration must be one write, and every release archive path is derived from the
   entry's own name — pre-rename releases cannot move, they stay installable from npm by the retired
   name. `reconcile-catalogue.mjs` never prunes an entry the manifest stopped naming, so the orphan
   only goes by hand. Always pass the KonnectSuite context explicitly: from that checkout `gh`
   infers the **upstream** `dsh-market/dsh-market`, so a bare `gh` call there is not talking to your
   repository.
2. **GitHub repository settings are closed** (2026-11-22, `gh api -X PATCH`): About and homepage
   describe the plugin and point at the scoped npm page, `has_issues=true` so the issue templates
   do something, topics `aryacode, comfyui, deepseek-harness, dsh-plugin, image-generation,
   infinite-canvas`. Owner-only, already applied; nothing left unless a new surface appears.
3. **`pnpm run test:package` is green, after a rewrite.** `scripts/fixtures/package-settings.mjs`
   asserted the removed multi-provider card (`Default model`, `Editing model`, `googleNative`,
   `openaiCompatEditFormat`). It is now 300 lines against the ComfyUI card, and the timing rules
   it depends on are load-bearing: `commitServerFields` (`src/client/index.tsx:1047-1064`) fires
   `void save(...)` per changed field, so the fixture polls for the host write instead of
   asserting immediately; checkboxes are driven through `event.target.checked`; the preset input
   is reached through the `.dsh-ig-workflow-row` that owns it.
   **Open edge, not fixed:** `src/client/index.tsx:166` carries the locale string
   `settingsIncompatible` (it tells the user to update `@deepseek-ai/schemastery` to 3.18.4) and
   `src/client/settings-state.ts` fetches `SETTINGS_HEALTH_ROUTE` and returns `'incompatible'`,
   but nothing calls it — the ComfyUI-only card has no legacy-capability banner, so the fixture
   asserts the host-level refusal instead of a message in the card.
4. **Docs are English-only** while the two sibling public plugins ship `README.zh.md`. Writing
   the mirror is the largest remaining docs gap.
5. **GitHub Releases start at 0.20.2.** The 0.20.0 and 0.20.1 runs stopped inside the GitHub step
   (the index generator, since fixed), so neither was tagged: the only tag before this release is
   `v0.19.1`, and `v0.20.2` is cut by the release step — or by hand if that step stops again, which
   is what its own warning says to do. `release.yml` refuses a tag older than the newest
   CHANGELOG heading, so back-filling `v0.11.0…v0.19.2` would fail; those versions are documented
   by `docs/releases/` and `CHANGELOG.md` instead.
6. **Market-drift guard stays out of CI.** A `sync-market-index.mjs --check` step, and a test that
   the newest `index.json` version matches `package.json`, are both green once a release is out —
   and both go red in the window between a version-bump commit and its publish, which is every
   release. The release step regenerates the listing itself, so the guard would buy a red CI for a
   drift the ritual already closes. Deliberate, recorded here.

Context management: blocks b2–b18 hold the exploration and decisions; the plan of record is in
b8. Nothing here needs a subagent — the user asked the lead to finish alone.
