/** Live endpoint-free instructions for the conversation model's image tools. */
import { resolveProvider, type Config } from './config.js'
import { safePromptText } from './shared.js'

export function imageToolContext(config: Config): string {
  let workflow = 'import a workflow in Settings > Plugins > Image Generation'
  try {
    const active = resolveProvider(config)
    workflow = active.workflow?.name ?? 'workflow selected in settings'
  } catch { /* Incomplete settings must not break the host system prompt. */ }
  return [
    `Image tools provider: local or remote ComfyUI at the configured endpoint; active workflow: ${JSON.stringify(safePromptText(workflow))}.`,
    'The workflow defines the output size; the only per-call option is the workflow name. Omit it to use the active workflow.',
    'Generate images with generate_image right away (prompt only). To edit an existing image, make several images or variations, import a reference photo, list workflows, search inspiration, or use the workbench canvas, first call image_tools (no arguments) to load those helper tools — they become callable in your next message — then use edit_image, generate_images, import_reference_image, list_workflows, find_inspiration, canvas_state or view_canvas.',
    'Edit workflows declare an image input placeholder — two opening braces, the word image, two closing braces — in a LoadImage field. If a text-to-image workflow is active, pass the workflow argument to pick an edit workflow.',
    'A local ComfyUI server that is down is started automatically on the first generate or edit call (bounded wait); if it still cannot start, the tool says why and points to the server controls in Settings > Plugins > Arya Image Gen.',
  ].join('\n')
}
