import { describe, expect, it, vi } from 'vitest'
import type { Context } from '@deepseek-ai/cordis'
import type { ToolDefinition } from '@deepseek-ai/dsh-tools'
import { ToolStep } from '@deepseek-ai/dsh-tools/pipeline'
import { apply } from '../src/index.js'
import {
  IMAGE_ACTIVATION_SKILLS,
  IMAGE_GATED_TOOL_NAMES,
  IMAGE_LOADER_TOOL_NAME,
  IMAGE_TOOL_NAMES,
  IMAGE_TOOL_NAME_LIST,
} from '../src/shared.js'

/** One fake Agent: the deferred registry keys its admission set by this object. */
interface FakeAgent {
  id: string
  session: {
    id: string
    header?: { tools?: { name: string }[] }
    requestHeader(): { tools?: { name: string }[] } | undefined
  }
}

function makeAgent(id: string, headerTools?: string[]): FakeAgent {
  const agent: FakeAgent = {
    id,
    session: {
      id: `sess-${id}`,
      ...(headerTools === undefined ? {} : { header: { tools: headerTools.map(name => ({ name })) } }),
      requestHeader() { return this.header },
    },
  }
  return agent
}

/** Stand-in for ToolsService: global registrations plus included per-Agent registries. */
function harness(options: { config?: Record<string, unknown>; agents?: FakeAgent[] } = {}) {
  const registered = new Map<string, ToolDefinition>()
  const included: { getAll(scope?: unknown): readonly ToolDefinition[]; get(name: string, scope?: unknown): ToolDefinition | undefined }[] = []
  const handlers = new Map<string, ((...args: unknown[]) => void)[]>()
  const logger = { info: vi.fn(), warn: vi.fn(), error: vi.fn() }
  const agents = new Map((options.agents ?? []).map(agent => [agent.session.id, agent]))
  const agentService = { list: () => [...agents.values()], get: (id: string) => agents.get(id) }

  const ownNames = () => new Set(registered.keys())
  const includedNames = (scope?: unknown) => included.flatMap(registry => registry.getAll(scope).map(tool => tool.name))

  const tools = {
    register(tool: ToolDefinition) {
      if (registered.has(tool.name)) throw new Error(`tool "${tool.name}" is already registered in this scope`)
      registered.set(tool.name, tool)
      return () => { registered.delete(tool.name) }
    },
    include(registry: typeof included[number]) {
      for (const name of new Set(registry.getAll().map(tool => tool.name))) {
        if (ownNames().has(name) || includedNames().includes(name)) {
          throw new Error(`tool "${name}" has several definitions in the scope that decides it`)
        }
      }
      included.push(registry)
      return () => { const index = included.indexOf(registry); if (index >= 0) included.splice(index, 1) }
    },
    getAll(scope?: unknown): readonly ToolDefinition[] {
      const merged = new Map<string, ToolDefinition>()
      for (const tool of registered.values()) merged.set(tool.name, tool)
      for (const registry of included) for (const tool of registry.getAll(scope)) merged.set(tool.name, tool)
      return [...merged.values()]
    },
    get(name: string, scope?: unknown): ToolDefinition | undefined {
      if (registered.has(name)) return registered.get(name)
      for (const registry of included) {
        const found = registry.get(name, scope)
        if (found !== undefined) return found
      }
      return undefined
    },
  }

  const ctx = {
    tools,
    effect: (setup: () => unknown) => setup(),
    plugin: vi.fn(),
    on(event: string, handler: (...args: unknown[]) => void) {
      const list = handlers.get(event) ?? []
      list.push(handler)
      handlers.set(event, list)
      return () => {}
    },
    get: (name: string) => name === 'agents' ? agentService : undefined,
    inject: vi.fn((services: string[], callback?: (owner: unknown) => unknown) => {
      if (services.includes('webServer') && callback !== undefined) return callback(ctx)
    }),
    webServer: { register: vi.fn(() => () => {}) },
    logger,
    attachments: {
      imageLimits: { maxImageBytes: 10 * 1024 * 1024, mediaTypes: ['image/png', 'image/jpeg', 'image/webp'] },
      readImage: vi.fn(),
      saveImage: vi.fn(async () => ({ attachmentId: 'sha256:x', mediaType: 'image/png', bytes: 1, width: 1, height: 1 })),
    },
  } as unknown as Context

  apply(ctx, { provider: 'comfyui', ...options.config })
  const loader = (): ToolDefinition => {
    const tool = registered.get(IMAGE_LOADER_TOOL_NAME)
    if (tool === undefined) throw new Error('image_tools was not registered')
    return tool
  }
  const names = (agent: FakeAgent): string[] => tools.getAll(agent).map(tool => tool.name)
  const emit = (event: string, ...args: unknown[]): void => {
    for (const handler of handlers.get(event) ?? []) handler(...args)
  }
  return { ctx, tools, registered, included, loader, names, agents, logger, emit }
}

/** Order the deferred registry returns its seven tools (the plugin's registration order). */
const GATED_IN_REGISTRATION_ORDER = [
  'canvas_state', 'view_canvas', 'generate_images', 'edit_image', 'list_workflows', 'import_reference_image', 'find_inspiration',
]

function execFor(agent?: FakeAgent): { agent?: FakeAgent; signal: AbortSignal; callId: string } {
  return {
    ...(agent === undefined ? {} : { agent }),
    signal: new AbortController().signal,
    callId: 'call-lazy-1',
  }
}

function capture(tools: { getAll(scope?: unknown): readonly ToolDefinition[] }, agent: FakeAgent): string[] {
  return ToolStep.capture(tools as never, agent as never).declarations.map(tool => tool.name)
}

async function loadAll(harnessed: ReturnType<typeof harness>, agent: FakeAgent) {
  const full = harnessed.loader() as unknown as {
    execute(args: unknown, exec: unknown): Promise<{
      status: string
      loaded: string[]
      alreadyLoaded: string[]
      callable: string[]
      message: string
    }>
  }
  return full.execute({}, execFor(agent))
}

describe('image tools lazy loading — initial registry surface', () => {
  it('exposes only generate_image and image_tools on a fresh session', () => {
    const h = harness()
    const agent = makeAgent('a1')

    expect([...h.registered.keys()]).toEqual([IMAGE_TOOL_NAMES.generateImage, IMAGE_LOADER_TOOL_NAME])
    expect(h.names(agent)).toEqual([IMAGE_TOOL_NAMES.generateImage, IMAGE_LOADER_TOOL_NAME])
    expect(h.included).toHaveLength(1)
    expect(h.included[0]!.getAll().map(tool => tool.name)).toEqual(GATED_IN_REGISTRATION_ORDER)
    expect(IMAGE_GATED_TOOL_NAMES).toEqual([
      'generate_images',
      'edit_image',
      'find_inspiration',
      'import_reference_image',
      'list_workflows',
      'canvas_state',
      'view_canvas',
    ])
    expect(IMAGE_TOOL_NAME_LIST).toEqual([
      'generate_image', 'generate_images', 'edit_image', 'find_inspiration',
      'import_reference_image', 'list_workflows', 'canvas_state', 'view_canvas',
    ])
    for (const name of IMAGE_GATED_TOOL_NAMES) expect(h.names(agent)).not.toContain(name)
  })

  it('keeps the anchor usable without a loader call and tells the model how to load helpers', () => {
    const h = harness()
    const anchor = h.registered.get(IMAGE_TOOL_NAMES.generateImage)!
    expect(anchor).toBeDefined()
    expect(anchor.description).toContain('Generate a new image')
    expect(anchor.description).toContain('image_tools')
    expect(anchor.description).toContain('next message')
    expect(Object.keys(anchor.parameters.properties ?? {})).toEqual(['prompt', 'workflow', 'width', 'height', 'steps', 'cfg'])

    const loader = h.loader()
    expect(loader.description).toContain('edit_image')
    expect(loader.description).toContain('next message')
    expect(loader.description).toContain('generate_image is already available')
    expect(Object.keys(loader.parameters.properties ?? {})).toEqual(['tools'])
  })

  it('refuses a second application that would register the same names twice', () => {
    const h = harness()
    const agent = makeAgent('a1')
    expect(h.names(agent)).toEqual(['generate_image', 'image_tools'])
    expect(() => apply(h.ctx, { provider: 'comfyui' })).toThrow(/already registered/)
    expect(h.names(agent)).toEqual(['generate_image', 'image_tools'])
  })
})

describe('image tools lazy loading — loader flow and next-step semantics', () => {
  it('admits all seven on image_tools({}) and they are callable in the next step, not the captured one', async () => {
    const h = harness()
    const agent = makeAgent('a1')
    const exec = execFor(agent)
    const stepBefore = ToolStep.capture(h.tools as never, agent as never)
    expect(stepBefore.declarations.map(tool => tool.name)).toEqual(['generate_image', 'image_tools'])

    const value = await loadAll(h, agent)
    expect(value.status).toBe('ready')
    expect(value.loaded).toEqual([...IMAGE_GATED_TOOL_NAMES])
    expect(value.alreadyLoaded).toEqual([])
    expect(value.callable).toEqual([...IMAGE_GATED_TOOL_NAMES])
    expect(value.message).toMatch(/^READY: loaded 7 image tools/)
    expect(value.message).toContain('NEXT message')
    for (const name of IMAGE_GATED_TOOL_NAMES) expect(value.message).toContain(name)

    // The step already captured does not change; the next capture carries them.
    expect(stepBefore.declarations.map(tool => tool.name)).toEqual(['generate_image', 'image_tools'])
    const stepNext = ToolStep.capture(h.tools as never, agent as never)
    expect(stepNext.declarations.map(tool => tool.name)).toEqual([
      'generate_image', 'image_tools', ...GATED_IN_REGISTRATION_ORDER,
    ])

    // Every hidden tool is reachable with its original definition and schema.
    const definitions = new Map(stepNext.declarations.map(tool => [tool.name, tool]))
    for (const name of IMAGE_GATED_TOOL_NAMES) {
      expect(h.tools.get(name, agent), `${name} must resolve for the agent after load`).toBeDefined()
      expect(definitions.has(name)).toBe(true)
      expect(typeof definitions.get(name)!.execute).toBe('function')
    }
    expect(Object.keys(definitions.get('edit_image')!.parameters.properties ?? {})).toEqual(expect.arrayContaining([
      'prompt', 'source', 'source_attachment_id', 'source_attachment_ids', 'source_path', 'source_paths', 'workflow', 'width', 'height', 'steps', 'cfg',
    ]))
    expect(Object.keys(definitions.get('generate_images')!.parameters.properties ?? {})).toEqual(['prompts', 'workflow', 'width', 'height', 'steps', 'cfg'])
    expect(Object.keys(definitions.get('find_inspiration')!.parameters.properties ?? {})).toEqual(['query', 'category', 'source', 'limit'])
    expect(Object.keys(definitions.get('import_reference_image')!.parameters.properties ?? {})).toEqual(['url', 'name'])
    expect(Object.keys(definitions.get('list_workflows')!.parameters.properties ?? {})).toEqual([])
    expect(Object.keys(definitions.get('canvas_state')!.parameters.properties ?? {})).toEqual([])
    expect(Object.keys(definitions.get('view_canvas')!.parameters.properties ?? {})).toEqual([])

    // Read-only gated tools run through their real handlers after load.
    const canvas = await definitions.get('canvas_state')!.execute({} as never, exec as never) as { connected: boolean; digest: string }
    expect(canvas.connected).toBe(false)
    expect(typeof canvas.digest).toBe('string')
    const workflows = await definitions.get('list_workflows')!.execute({} as never, exec as never) as { workflows: unknown[] }
    expect(Array.isArray(workflows.workflows)).toBe(true)
    expect(workflows.workflows.length).toBeGreaterThan(0)
    const inspiration = await definitions.get('find_inspiration')!.execute({ query: 'poster' } as never, exec as never) as { total: number; hits: unknown[] }
    expect(typeof inspiration.total).toBe('number')
    expect(Array.isArray(inspiration.hits)).toBe(true)
  })

  it('loads only the requested names and fills in gaps on later calls', async () => {
    const h = harness()
    const agent = makeAgent('a1')
    const full = h.loader() as unknown as { execute(args: unknown, exec: unknown): Promise<{ status: string; loaded: string[]; alreadyLoaded: string[]; callable: string[] }> }

    const first = await full.execute({ tools: ['edit_image'] }, execFor(agent))
    expect(first.status).toBe('ready')
    expect(first.loaded).toEqual(['edit_image'])
    expect(first.callable).toEqual(['edit_image'])
    expect(h.names(agent)).toContain('edit_image')
    expect(h.names(agent)).not.toContain('generate_images')

    const second = await full.execute({ tools: ['list_workflows', 'edit_image'] }, execFor(agent))
    expect(second.status).toBe('ready')
    expect(second.loaded).toEqual(['list_workflows'])
    expect(second.alreadyLoaded).toEqual(['edit_image'])
    expect(second.callable).toEqual(['edit_image', 'list_workflows'])

    const third = await full.execute({}, execFor(agent))
    expect(third.loaded).toEqual(IMAGE_GATED_TOOL_NAMES.filter(name => !['edit_image', 'list_workflows'].includes(name)))
    expect(third.alreadyLoaded).toEqual(['edit_image', 'list_workflows'])
    expect(third.callable).toEqual([...IMAGE_GATED_TOOL_NAMES])
  })

  it('rejects unknown, empty and malformed requests atomically naming the valid tools', async () => {
    const h = harness()
    const agent = makeAgent('a1')
    const full = h.loader() as unknown as { execute(args: unknown, exec: unknown): Promise<unknown> }

    await expect(full.execute({ tools: ['edit_image', 'no_such_tool'] }, execFor(agent)))
      .rejects.toThrow(/does not offer "no_such_tool".*valid names: generate_images, edit_image, find_inspiration, import_reference_image, list_workflows, canvas_state, view_canvas/)
    expect(h.names(agent)).toEqual(['generate_image', 'image_tools'])

    await expect(full.execute({ tools: [] }, execFor(agent))).rejects.toThrow(/empty; omit it to load all seven/)
    await expect(full.execute({ tools: 'edit_image' }, execFor(agent))).rejects.toThrow(/must be an array/)
    await expect(full.execute({ tools: [42] }, execFor(agent))).rejects.toThrow(/must be a string/)
    expect(h.names(agent)).toEqual(['generate_image', 'image_tools'])
    expect(h.logger.warn).toHaveBeenCalledWith(expect.stringContaining('image_tools refused'))
  })

  it('is idempotent for repeated and concurrent loader calls', async () => {
    const h = harness()
    const agent = makeAgent('a1')
    const full = h.loader() as unknown as { execute(args: unknown, exec: unknown): Promise<{ status: string; loaded: string[]; alreadyLoaded: string[]; callable: string[] }> }

    const [one, two] = await Promise.all([full.execute({}, execFor(agent)), full.execute({}, execFor(agent))])
    const statuses = [one.status, two.status].sort()
    expect(statuses).toEqual(['already_loaded', 'ready'])
    const ready = one.status === 'ready' ? one : two
    const already = one.status === 'already_loaded' ? one : two
    expect(ready.loaded).toEqual([...IMAGE_GATED_TOOL_NAMES])
    expect(already.loaded).toEqual([])
    expect(already.alreadyLoaded).toEqual([...IMAGE_GATED_TOOL_NAMES])
    expect(already.callable).toEqual([...IMAGE_GATED_TOOL_NAMES])
    expect(already.message).toMatch(/^Already loaded:/)
    expect(already.message).toContain('NEXT message')

    const third = await full.execute({}, execFor(agent))
    expect(third.status).toBe('already_loaded')
    expect(h.names(agent)).toEqual(['generate_image', 'image_tools', ...GATED_IN_REGISTRATION_ORDER])
    const admissions = h.logger.info.mock.calls.filter(call => String(call[0]).includes('image tools admitted'))
    expect(admissions).toHaveLength(1)
    expect(admissions[0]![0]).toContain('trigger=loader')
  })

  it('isolates admission per Agent; another fresh session sees only anchor and loader', async () => {
    const h = harness()
    const a = makeAgent('a1')
    const b = makeAgent('b1')
    await loadAll(h, a)
    expect(h.names(a)).toEqual(['generate_image', 'image_tools', ...GATED_IN_REGISTRATION_ORDER])
    expect(h.names(b)).toEqual(['generate_image', 'image_tools'])
    expect(capture(h.tools, b)).toEqual(['generate_image', 'image_tools'])
    expect(h.tools.get('edit_image', b)).toBeUndefined()
  })

  it('fails clearly when the loader runs without an Agent', async () => {
    const h = harness()
    const full = h.loader() as unknown as { execute(args: unknown, exec: unknown): Promise<unknown> }
    await expect(full.execute({}, { signal: new AbortController().signal, callId: 'c1' }))
      .rejects.toThrow(/only run inside a conversation session/)
  })

  it('keeps the catalogue bounded, truthful, and under 160 chars per line', () => {
    const h = harness()
    const loader = h.loader() as unknown as { guidance?: { section?: string; order?: string; text?: unknown } }
    expect(loader.guidance?.section).toBe('dsh-image-gen:image-tools')
    expect(loader.guidance?.order).toBe('MCP_SERVERS')
    const text = String(loader.guidance?.text ?? '')
    expect(text.length).toBeLessThanOrEqual(1300)
    for (const name of IMAGE_GATED_TOOL_NAMES) {
      expect(text.split(`- ${name}:`).length - 1).toBe(1)
    }
    for (const line of text.split('\n').filter(line => line.startsWith('- '))) {
      expect(line.length).toBeLessThanOrEqual(160)
    }
    expect(text).toContain('generate_image is always available')
  })
})

describe('image tools lazy loading — activation paths and resume', () => {
  it('admits the group after a successful image skill result, not after a failed one', () => {
    const h = harness()
    const a = makeAgent('a1')
    const b = makeAgent('b1')
    h.emit('tools/result', { agent: a, name: 'skill', arguments: { name: IMAGE_ACTIVATION_SKILLS[0] } }, { isError: true })
    expect(h.names(a)).toEqual(['generate_image', 'image_tools'])
    h.emit('tools/result', { agent: b, name: 'skill', arguments: { name: 'office' } }, { isError: false })
    expect(h.names(b)).toEqual(['generate_image', 'image_tools'])
    h.emit('tools/result', { agent: a, name: 'skill', arguments: { name: IMAGE_ACTIVATION_SKILLS[0] } }, { isError: false })
    expect(h.names(a)).toEqual(['generate_image', 'image_tools', ...GATED_IN_REGISTRATION_ORDER])
    expect(h.names(b)).toEqual(['generate_image', 'image_tools'])
    expect(h.logger.info).toHaveBeenCalledWith(expect.stringContaining(`trigger=skill:${IMAGE_ACTIVATION_SKILLS[0]}`))
  })

  it('admits the group on the /skill invocation event for the matching session', () => {
    const h = harness()
    const a = makeAgent('a1')
    h.agents.set(a.session.id, a)
    h.emit('session/event', a.session, { type: 'user/message', data: { source: { kind: 'skill-invocation', name: IMAGE_ACTIVATION_SKILLS[1] } } })
    expect(h.names(a)).toEqual(['generate_image', 'image_tools', ...GATED_IN_REGISTRATION_ORDER])
    const b = makeAgent('b1')
    h.emit('session/event', b.session, { type: 'user/message', data: { source: { kind: 'skill-invocation', name: 'office' } } })
    expect(h.names(b)).toEqual(['generate_image', 'image_tools'])
  })

  it('restores a previously loaded group from the request header at startup and on agent/created', () => {
    const resumed = makeAgent('resumed', ['generate_image', 'image_tools', 'edit_image', 'list_workflows'])
    const anchorOnly = makeAgent('anchor-only', ['generate_image', 'image_tools'])
    const h = harness({ agents: [resumed, anchorOnly] })
    expect(h.names(resumed)).toEqual(['generate_image', 'image_tools', ...GATED_IN_REGISTRATION_ORDER])
    expect(h.names(anchorOnly)).toEqual(['generate_image', 'image_tools'])
    expect(h.logger.info).toHaveBeenCalledWith(expect.stringContaining('trigger=restore'))

    const late = makeAgent('late', ['view_canvas'])
    h.agents.set(late.session.id, late)
    h.emit('agent/created', { agent: late })
    expect(h.names(late)).toEqual(['generate_image', 'image_tools', ...GATED_IN_REGISTRATION_ORDER])
    expect(h.names(anchorOnly)).toEqual(['generate_image', 'image_tools'])

    // Restoring twice (resume + created) does not admit twice.
    h.emit('agent/created', { agent: late })
    const admissions = h.logger.info.mock.calls.filter(call => String(call[0]).includes('image tools admitted') && String(call[0]).includes('session=sess-late'))
    expect(admissions).toHaveLength(1)
  })

  it('logs a restore failure instead of swallowing it', () => {
    const broken: FakeAgent = { id: 'broken', session: { id: 'sess-broken', requestHeader() { throw new Error('header unreadable') } } }
    const h = harness({ agents: [broken] })
    expect(h.names(broken)).toEqual(['generate_image', 'image_tools'])
    expect(h.logger.error).toHaveBeenCalledWith(expect.stringContaining('could not restore image tools'))
    expect(h.logger.error).toHaveBeenCalledWith(expect.stringContaining('header unreadable'))
  })
})
