# Agent notes - dsh-arya-image-gen

AryaCode fork of `shanliuling/dsh-image-gen`, reduced to a single provider: your
local ComfyUI server. A DeepSeek Harness plugin - it installs into any DSH web
profile, and AryaCode is one rebranded DSH build. `main`. Releases are versioned
per commit (`v0.20.0` and counting). Distribution is GitHub-main: the built
payload (`lib/index.js`, `lib/client.js`, `lib/agent-toolset.js`,
`lib/types/**/*.d.ts`) is committed, installs use
`github:KonnectSuite/dsh-arya-image-gen`, and npm is no longer the install path.
The package name stays `@aryacode/dsh-arya-image-gen` because the profile
dependency and internal imports use it; 0.19.2 and older were the unscoped
`dsh-arya-image-gen`. The plugin id, routes and settings namespace are
`dsh-image-gen` / `image-gen` and do **not** follow the package name.

## Commands

    pnpm install
    pnpm run typecheck      # tsc --noEmit
    pnpm test               # vitest run (36 specs under tests/)
    pnpm run build          # sync workflows -> tsc -> tsdown
    pnpm run pack:check     # pnpm pack --dry-run
    pnpm run test:package   # node scripts/check-package.mjs
    pnpm run sync:workflows # docs/workflows/*.json -> src/generated/
    pnpm release <x.y.z>    # tag, push, GitHub Release; no npm publish

`.github/workflows/ci.yml` runs typecheck, test, build, pack:check and
test:package on ubuntu and windows, node 24, pnpm 11.7.0, and on Ubuntu it also
fails when the committed `lib/` is stale after a build. The engine floor in
`package.json` is `^22.19.0 || >=24.0.0`. There is no `prepare` script: the
shipped payload is committed, so a `github:` install needs no build.

## Rules

1. **`src/generated/default-workflows.ts` is generated.** It comes from
   `docs/workflows/*.json` via `scripts/sync-default-workflows.mjs`, which
   `pnpm run build` runs. Never edit it by hand, and never edit it without
   editing the JSON: `tests/default-workflows.spec.ts` fails when it is stale.
2. **`docs/workflows/*.json` is the prefill pack, not the published pack.** The
   sibling repo `arya-comfyui-workflows` distributes API-format JSONs that users
   import by hand; the file names differ and no script syncs the two. Do not
   assume a change in one reaches the other.
3. **`docs/image-room-spec.md` is deliberately gitignored** - a working draft,
   not part of the plugin. Do not commit it.
4. **The shipped payload is committed; everything else generated stays out.**
   `lib/index.js`, `lib/client.js`, `lib/agent-toolset.js` and
   `lib/types/**/*.d.ts` are tracked deliberately, so a `github:` install needs
   no build. Source maps (`lib/*.map`), the plugin's write target
   `dsh-arya-image-gen/`, `arya-comfyui-workflows.zip`, `*.tgz`, `launch-dev.cmd`,
   `banner-build/` and the dev logs stay ignored.
5. **Conventional commits with the version in the subject.** `fix:` / `feat:` /
   `chore:` ending in `(vX.Y.Z)`, with the bump in the same commit. Release
   notes live under `docs/releases/`, and the matching `## X.Y.Z` section in
   `CHANGELOG.md` lands in the same commit: `release-git.mjs` reads that section
   for the GitHub Release and `release.yml` cuts the same section if it runs.
6. **`main` is the artifact.** A commit that changes `src/` rebuilds and commits
   the shipped `lib/` subset in the same commit; CI's Ubuntu job fails when
   `git diff --exit-code -- lib` is dirty after `pnpm build`. Never commit source
   maps. The central market card is frozen at the last npm version (0.20.2) and
   is not a distribution path.
7. **No HTML/SVG renderer.** `render_html`, `render_svg`,
   `list_render_templates`, the render route, the Chromium driver and the Studio
   Render tab were removed on purpose (v0.19.0): a model with its own HTML and
   SVG ability reached for them and drifted, and a rasterized page proved
   nothing. Do not reintroduce them, and do not ship a browser dependency.
8. **The preset is one small row list plus a mask.** The Arya Image preset keeps
   the image tools and a core set, and its last row
   (`@aryacode/dsh-arya-image-gen/agent-toolset`) masks every other globally
   registered tool. A restriction can only name inherited globals, so a tool
   provided by the preset's own rows cannot be masked: to keep the session small,
   add a tool to `coreToolNames` in `src/agent-preset/definition.ts`, not to
   `presetToolRows`.
9. **Public surfaces say what the plugin is, not what it replaced.** No "fork
   of", no removed-provider history, no "coming soon" in `README.md`,
   `README.zh.md`, the settings page or the release notes. Provenance belongs in
   `NOTICE`, the licence footer and `docs/releases/`. A doc line that names a
   setting, a tool, a workflow or an install path must match the code, and if it
   describes something not yet published it says so plainly.
10. **Docs are English-only for now**, while the other two public AryaCode
    plugins ship `README.zh.md`. That is a known gap against the market's
    EN+ZH parity rule, recorded in `HANDOFF.md`; if you write the Chinese
    mirror, keep it in step with the English one in the same commit.

## Known rough edges

- `scripts/fixtures/package-settings.mjs` still asserts the removed
  multi-provider settings card (`Default model`, `Editing model`,
  `googleNative`, `openaiCompatEditFormat`), so `pnpm run test:package` fails
  until it is rewritten against the ComfyUI card. The other four CI checks pass.
- Docs are English-only (rule 10).
- No git tag exists below `v0.19.1`, so GitHub Releases start at the next
  version; older versions are documented through `docs/releases/` only.
- The GitHub repository settings are not files: About still points at the
  upstream project and Issues are disabled. Both need the owner.
- The fork relationship with `shanliuling/dsh-image-gen` is permanent. Upstream
  sync is manual and rare; treat this tree as its own project.

## Releasing

A version bump is not a release, and a release is a git tag, not an npm upload.
From a clean `main`, with the version already under `## <version>` in
`CHANGELOG.md` and a note under `docs/releases/`:

    pnpm release 0.20.3

`scripts/release-git.mjs` sets `package.json`, runs typecheck, tests, build and
pack check, commits the source plus the rebuilt `lib/` payload, tags `v0.20.3`,
pushes `main` and the tag, and attaches the packed tarball and sha256 to the
GitHub Release. `.github/workflows/release.yml` creates or edits the same
release from the changelog section if it wins the race.

Before running it: the bump, the `CHANGELOG.md` section, the note under
`docs/releases/` and `(vX.Y.Z)` in the commit subject all land together (rule
5), and the tree must be clean - a release is reproducible from a commit. The
central market catalogue is not updated for a git tag; its card stays at the
last npm version (0.20.2), and the README says so. Never hand-edit
`data/arya-plugins.json`. A hot-copy into a profile's `node_modules` is a debug
aid, never a release: no other machine and no update check can see it.

A rename is a release, not an edit: the package name, `cordis.patch.yml`, the
`tsdown.config.ts` bundle ids, `ARYA_IMAGE_TOOLSET_MODULE` and the packaging
fixture move in one commit, the old name is deprecated in place and never
unpublished, and the docs state which name the install path actually uses.
