/**
 * Real-host integration: the built plugin source mounted on the host's own
 * cordis Context, ToolsService and NativeToolRegistry (the same 0.3.0-rc.2
 * contracts the app uses), with only systemPrompt and attachments stubbed.
 */
import { afterEach, describe, expect, it } from 'vitest'
import { Context } from '@deepseek-ai/cordis'
import ToolRuntime from '@deepseek-ai/dsh-tools'
import { NativeToolRegistry, ToolStep } from '@deepseek-ai/dsh-tools/pipeline'
import { apply } from '../src/index.js'

const contexts: Context[] = []

interface FakeAgent {
  id: string
  session: { id: string; requestHeader(): { tools?: unknown } | undefined }
}

function agent(id: string): FakeAgent {
  return { id, session: { id: `sess-${id}`, requestHeader: () => undefined } }
}

async function mount(options: { agents?: FakeAgent[] } = {}) {
  const sections: { name?: string; text?: unknown; order?: number }[] = []
  const ctx = new Context()
  contexts.push(ctx)
  ctx.provide('systemPrompt', {
    tools() { return () => {} },
    section(section: { name?: string; text?: unknown; order?: number }) { sections.push(section); return () => {} },
    context() { return () => {} },
    getSectionOrder(name: string) { return name === 'MCP_SERVERS' ? 3100 : 100 },
    getContextOrder() { return 0 },
  })
  ctx.provide('attachments', { imageLimits: { maxImageBytes: 1_000_000, mediaTypes: ['image/png'] }, readImage() {}, saveImage() {} })
  if (options.agents !== undefined) {
    ctx.provide('agents', {
      list: () => options.agents ?? [],
      get: (id: string) => (options.agents ?? []).find(item => item.session.id === id),
    })
  }
  await ctx.plugin(ToolRuntime)
  ctx.tools.setRoot(new NativeToolRegistry())
  apply(ctx, { provider: 'comfyui', agentPreset: false } as never)
  return { ctx, sections }
}

afterEach(async () => {
  for (const ctx of contexts.splice(0)) await ctx.fiber.dispose()
})

describe('image tools on the real host ToolsService', () => {
  it('lists only generate_image and image_tools until image_tools loads the rest for one step later', async () => {
    const { ctx, sections } = await mount()
    const a = agent('a')
    const b = agent('b')

    expect(ctx.tools.getAll(a as never).map(tool => tool.name)).toEqual(['generate_image', 'image_tools'])
    const catalogue = sections.find(section => section.name === 'dsh-image-gen:image-tools')
    expect(catalogue, 'image_tools must register its catalogue guidance section').toBeDefined()
    expect(catalogue?.order).toBe(3100)
    // The host wraps guidance text as (context) => guidanceText(...); render it
    // for agent a's scope the way the system prompt would.
    const rendered = typeof catalogue?.text === 'function'
      ? (catalogue.text as (context: { scope?: unknown }) => string)({ scope: a })
      : String(catalogue?.text ?? '')
    expect(rendered).toContain('edit_image')
    expect(rendered).toContain('generate_image is always available')

    const stepBefore = ToolStep.capture(ctx.tools, a as never)
    expect(stepBefore.declarations.map(tool => tool.name)).toEqual(['generate_image', 'image_tools'])

    const loader = ctx.tools.get('image_tools', a as never)
    expect(loader).toBeDefined()
    const value = await (loader as unknown as { execute(args: unknown, exec: unknown): Promise<{ status: string; loaded: string[]; callable: string[] }> })
      .execute({}, { agent: a, signal: new AbortController().signal, callId: 'call-int-1' })
    expect(value.status).toBe('ready')
    expect(value.loaded).toHaveLength(7)

    // The captured step is unchanged; the next capture carries all eight tools.
    expect(stepBefore.declarations.map(tool => tool.name)).toEqual(['generate_image', 'image_tools'])
    expect(ctx.tools.getAll(a as never).map(tool => tool.name)).toEqual([
      'generate_image', 'image_tools', 'canvas_state', 'view_canvas', 'generate_images', 'edit_image',
      'list_workflows', 'import_reference_image', 'find_inspiration',
    ])
    expect(ToolStep.capture(ctx.tools, a as never).declarations).toHaveLength(9)

    // Another Agent on the same host registry is unaffected.
    expect(ctx.tools.getAll(b as never).map(tool => tool.name)).toEqual(['generate_image', 'image_tools'])

    // A second call reports everything already loaded and changes nothing.
    const again = await (loader as unknown as { execute(args: unknown, exec: unknown): Promise<{ status: string; loaded: string[]; alreadyLoaded: string[] }> })
      .execute({}, { agent: a, signal: new AbortController().signal, callId: 'call-int-2' })
    expect(again.status).toBe('already_loaded')
    expect(again.loaded).toEqual([])
    expect(again.alreadyLoaded).toHaveLength(7)
    expect(ToolStep.capture(ctx.tools, a as never).declarations).toHaveLength(9)
  })

  it('restores the deferred group at mount for a resumed session header and leaves a fresh agent lean', async () => {
    const resumed = agent('resumed') as FakeAgent & { session: { header?: { tools: { name: string }[] } } }
    resumed.session.header = { tools: [{ name: 'generate_image' }, { name: 'edit_image' }] }
    resumed.session.requestHeader = () => resumed.session.header
    const fresh = agent('fresh')
    const { ctx } = await mount({ agents: [resumed, fresh] })

    expect(ctx.tools.getAll(resumed as never).map(tool => tool.name)).toEqual([
      'generate_image', 'image_tools', 'canvas_state', 'view_canvas', 'generate_images', 'edit_image',
      'list_workflows', 'import_reference_image', 'find_inspiration',
    ])
    expect(ctx.tools.getAll(fresh as never).map(tool => tool.name)).toEqual(['generate_image', 'image_tools'])
    expect(ctx.tools.get('edit_image', resumed as never)).toBeDefined()
    expect(ctx.tools.get('edit_image', fresh as never)).toBeUndefined()
  })
})
