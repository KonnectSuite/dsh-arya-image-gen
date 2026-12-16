# Arya Image Gen

[![Version](https://img.shields.io/badge/version-0.20.3-informational.svg)](CHANGELOG.md)
[![License: Apache 2.0](https://img.shields.io/badge/license-Apache%202.0-f5c542.svg)](LICENSE)
![ComfyUI](https://img.shields.io/badge/provider-ComfyUI-8b5cf6.svg)
![DSH 0.3.0-rc.2](https://img.shields.io/badge/DSH-0.3.0--rc.2-6b4fbb.svg)

**ComfyUI-native image creation for DeepSeek Harness / AryaCode.** In-chat generation, an AI
creative canvas, Studio batch creation, workflow comparison, prompt inspiration, a gallery and
built-in ComfyUI server control - without leaving the harness.

## What it does

- **In-chat generation.** Ask the model to generate or edit an image; the tools call your ComfyUI
  server with the chosen workflow.
- **Creative canvas.** Generate on an infinite canvas, edit an image by instruction, keep
  revisions and switch between them.
- **Studio workbench.** Batch creation from a workflow, compare models/workflows side by side.
- **Workflows.** Ships workflows and the **Arya Image** preset, and can sync and browse ComfyUI
  API-format workflows.
- **Prompt inspiration and gallery.** Browse example prompts and prior results; reference images
  from the web can be attached to a generation.
- **Server control.** Start, stop and watch a local ComfyUI server with live progress, or point
  the plugin at a remote ComfyUI server.

## Screenshots

![Arya Image Gen feature overview](docs/assets/readme/hero-arya-wide.webp)

![The Arya Image Gen Studio workbench](docs/assets/readme/studio-workbench.webp)

![The creative canvas generating an image](docs/assets/readme/canvas-generate.webp)

![Comparing the same prompt across models and workflows](docs/assets/readme/multi-model-compare.webp)

More previews are in `docs/assets/readme/`.

## Requirements

| Component | Requirement |
| --- | --- |
| Host | DSH / AryaCode `>=0.1.7 <1 \|\| ^0.3.0-rc.2` |
| Node.js | `^22.19.0 \|\| >=24.0.0` |
| Host-provided peers | `@deepseek-ai/cordis` `>=4.0.0 <5`, `@deepseek-ai/schemastery` `>=3.18.4 <4`, `react` `>=18.2.0 <19` |
| ComfyUI | A local or remote ComfyUI server reachable from this machine. The plugin can start a local server for you; see [docs/install-comfyui.md](docs/install-comfyui.md). |

## Install into DSH / AryaCode

### From the Arya plugin index (Discover)

1. Open **Plugins -> Discover**.
2. Choose **Add index source** (or the index menu -> **Manage index sources...**) and add:

   ```text
   https://cdn.jsdelivr.net/gh/KonnectSuite/arya-plugin-index@main/index.json
   ```

3. Find **Arya Image Gen**, open its page and press **Install**.

### From Plugin Manager (Git)

1. Open **Plugins -> Installed** and install a plugin from a Git spec.
2. Enter `github:KonnectSuite/dsh-arya-image-gen` (default branch) or pin a release tag:
   `github:KonnectSuite/dsh-arya-image-gen#v0.20.3`.
3. Confirm the install and restart AryaCode if the Plugins page asks.

### Not from npm

AryaCode plugins are distributed from GitHub and the plugin index above. This plugin is **no
longer installed from npm**; the registry copy may be missing or older.

## Usage

1. After install, open the **Arya Image Gen** entry (and its canvas/Studio pages) from AryaCode.
2. On first run, open **Settings** and point the plugin at your ComfyUI server - local (the
   built-in server control can start it) or remote - and choose the default workflow/model.
3. In chat, ask for an image; on the canvas, generate or edit; in Studio, batch a workflow and
   compare results.
4. See [docs/index.md](docs/index.md), [docs/comfyui-workflows.md](docs/comfyui-workflows.md)
   and [docs/reference-images.md](docs/reference-images.md) for details.

## Configuration

All settings live on the plugin's Settings page: ComfyUI server address and launch options,
default workflow and model, gallery and output options. No environment variable is required.
Release notes for every version are under `docs/releases/`.

## Development

```powershell
pnpm install
pnpm typecheck
pnpm build
pnpm test
pnpm test:package
pnpm pack:check
```

`pnpm sync:workflows` refreshes the bundled workflows.

## Changelog

See [CHANGELOG.md](CHANGELOG.md) and the per-release pages under `docs/releases/`. This branch
adds `^0.3.0-rc.2` to `engines.dsh` and `dsh.engines.dsh` so AryaCode 0.3.0-rc.2 admits the
plugin; no code changed.

## License

[Apache-2.0](LICENSE). Third-party notices: [NOTICE](NOTICE).

## Credits

ComfyUI and its workflow community. Plugin by AryaCode / KonnectSuite.
