import type { Context } from '@deepseek-ai/cordis'
import type { ToolDefinition } from '@deepseek-ai/dsh-tools'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { apply } from '../src/index.js'

/**
 * Hosts whose settings service cannot take an installSection call: DSH 0.1.7
 * (SettingsForms serves the entry's Config schema through the loader, keyed by
 * entry id) and a bare host with no settings service at all (the inject
 * callback never fires). Both must boot, register tools, and stay silent —
 * the composition entry is what the settings UI degrades to, by design.
 */
function harness(options: { settingsService?: unknown } = {}): {
  ctx: Context
  tools: ToolDefinition[]
  included: { getAll(): readonly ToolDefinition[] }[]
} {
  const tools: ToolDefinition[] = []
  const included: { getAll(): readonly ToolDefinition[] }[] = []
  const ctx = {
    tools: {
      register: (tool: ToolDefinition) => { tools.push(tool); return () => {} },
      include: (registry: { getAll(): readonly ToolDefinition[] }) => { included.push(registry); return () => {} },
      getAll: () => tools,
      get: (name: string) => tools.find(tool => tool.name === name),
    },
    on: vi.fn(() => () => {}),
    get: vi.fn(() => undefined),
    effect: (setup: () => unknown) => setup(),
    // Stand-in for the cordis mount point the preset registration uses; no
    // preset registry is provided here, so the mount never registers.
    plugin: vi.fn(),
    webServer: { register: vi.fn(() => () => {}) },
    credentials: { resolve: vi.fn(async () => ({ value: 'test-key' })) },
    inject: vi.fn((services: string[], callback: (owner: Context) => void) => {
      if (services.includes('webServer')) callback(ctx)
      if (services.includes('settings') && options.settingsService !== undefined) {
        callback({ settings: options.settingsService } as unknown as Context)
      }
    }),
    attachments: {
      imageLimits: {
        maxImageBytes: 10 * 1024 * 1024,
        mediaTypes: ['image/png', 'image/jpeg', 'image/webp', 'image/gif'],
      },
      readImage: vi.fn(),
      saveImage: vi.fn(async () => ({
        attachmentId: 'sha256:saved-image', mediaType: 'image/png', bytes: 12, width: 32, height: 24,
      })),
    },
    logger: { warn: vi.fn() },
  } as unknown as Context
  return { ctx, tools, included }
}

describe('settings degradation without an installSection service', () => {
  afterEach(() => { vi.clearAllMocks() })

  it('stays silent on a 0.1.7 settings service, which the loader serves instead', () => {
    const { ctx, tools, included } = harness({ settingsService: { describe: vi.fn(), update: vi.fn() } })

    expect(() => apply(ctx, { provider: 'google', saveToWorkspace: false })).not.toThrow()

    // The anchor and the loader are always registered; the other seven image
    // tools live in the included per-Agent registry. Tools still work off the
    // composition entry; the settings form comes from the loader's projection
    // of this entry's Config schema, so nothing here registers and nothing warns.
    expect(tools.map(tool => tool.name)).toEqual(['generate_image', 'image_tools'])
    expect(included).toHaveLength(1)
    expect(included[0]!.getAll().map(tool => tool.name)).toEqual([
      'canvas_state', 'view_canvas', 'generate_images', 'edit_image', 'list_workflows', 'import_reference_image', 'find_inspiration',
    ])
    expect(ctx.inject).toHaveBeenCalledWith(['settings'], expect.any(Function))
    expect(ctx.logger.warn).not.toHaveBeenCalled()
  })

  it('degrades quietly when the host exposes no settings service', () => {
    const { ctx, tools, included } = harness()

    expect(() => apply(ctx, { provider: 'google', saveToWorkspace: false })).not.toThrow()

    expect(tools.map(tool => tool.name)).toEqual(['generate_image', 'image_tools'])
    expect(included).toHaveLength(1)
    expect(included[0]!.getAll().map(tool => tool.name)).toEqual([
      'canvas_state', 'view_canvas', 'generate_images', 'edit_image', 'list_workflows', 'import_reference_image', 'find_inspiration',
    ])
    expect(ctx.logger.warn).not.toHaveBeenCalled()
    // Optional service injection for the canvas system-prompt context:
    // declaring a dependency that this bare host never provides is safe (the
    // callback never fires), which is exactly the graceful degradation this
    // test guards.
    expect(ctx.inject).toHaveBeenCalledWith(['systemPrompt'], expect.any(Function))
  })
})
