import { afterEach, describe, expect, it, vi } from 'vitest'
import { ComfyUIReadiness, type ComfyUIServerControl } from '../src/comfyui-readiness.js'
import { ComfyUIServerManager, comfyUIServerConfigOf } from '../src/comfyui-server.js'

function deferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (error: unknown) => void
  const promise = new Promise<T>((res, rej) => { resolve = res; reject = rej })
  return { promise, resolve, reject }
}

function readiness(overrides: { baseURL?: string; startOnUse?: boolean; timeoutMs?: number; control?: ComfyUIServerControl; now?: () => number } = {}) {
  const logs: { level: string; message: string }[] = []
  const control: ComfyUIServerControl = overrides.control ?? {
    status: vi.fn(async () => ({ up: false })),
    start: vi.fn(async () => ({ up: true })),
  }
  const instance = new ComfyUIReadiness({
    baseURL: () => overrides.baseURL ?? 'http://127.0.0.1:8188',
    startOnUse: () => overrides.startOnUse ?? true,
    timeoutMs: () => overrides.timeoutMs ?? 180_000,
    control,
    log: (level, message) => { logs.push({ level, message }) },
    ...(overrides.now === undefined ? {} : { now: overrides.now }),
  })
  return { instance, control, logs }
}

afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks() })

describe('ComfyUI start-on-use readiness', () => {
  it('is a no-op when /system_stats already answers', async () => {
    const control: ComfyUIServerControl = {
      status: vi.fn(async () => ({ up: true })),
      start: vi.fn(async () => ({ up: true })),
    }
    const { instance, logs } = readiness({ control })
    await expect(instance.ensureReady()).resolves.toEqual({ started: false, elapsedMs: 0 })
    expect(control.start).not.toHaveBeenCalled()
    expect(logs).toEqual([])
  })

  it('starts a down local server once, passes the configured timeout, and reports ready', async () => {
    let up = false
    const control: ComfyUIServerControl = {
      status: vi.fn(async () => ({ up })),
      start: vi.fn(async () => { up = true; return { up: true } }),
    }
    const { instance, logs } = readiness({ control, timeoutMs: 45_000, now: (() => { let t = 1_000; return () => (t += 2_500) })() })
    const result = await instance.ensureReady()
    expect(result).toEqual({ started: true, elapsedMs: 2_500 })
    expect(control.start).toHaveBeenCalledTimes(1)
    expect(control.start).toHaveBeenCalledWith(45_000)
    expect(logs.some(entry => entry.level === 'info' && entry.message.includes('starting it on first use (timeout 45 s)'))).toBe(true)
    expect(logs.some(entry => entry.level === 'info' && entry.message.includes('ComfyUI is ready'))).toBe(true)
    // A later call sees it up and does not start again.
    await expect(instance.ensureReady()).resolves.toEqual({ started: false, elapsedMs: 0 })
    expect(control.start).toHaveBeenCalledTimes(1)
  })

  it('shares one in-flight start across concurrent calls (no duplicate spawn)', async () => {
    const startGate = deferred<{ up: boolean }>()
    const control: ComfyUIServerControl = {
      status: vi.fn(async () => ({ up: false })),
      start: vi.fn(() => startGate.promise),
    }
    const { instance, logs } = readiness({ control })
    const calls = [instance.ensureReady(), instance.ensureReady(), instance.ensureReady()]
    await vi.waitFor(() => { expect(control.start).toHaveBeenCalledTimes(1) })
    startGate.resolve({ up: true })
    const results = await Promise.all(calls)
    expect(results.every(result => result.started)).toBe(true)
    expect(control.start).toHaveBeenCalledTimes(1)
    expect(logs.filter(entry => entry.message.includes('starting it on first use'))).toHaveLength(1)
  })

  it('turns a failed start into a clear error, logs it, and retries on the next call', async () => {
    let attempts = 0
    const control: ComfyUIServerControl = {
      status: vi.fn(async () => ({ up: false })),
      start: vi.fn(async () => {
        attempts += 1
        if (attempts === 1) throw new Error('Python interpreter not found: C:\\nope\\python.exe — set the path in Settings')
        return { up: true }
      }),
    }
    const { instance, logs } = readiness({ control, timeoutMs: 30_000 })
    const error = await instance.ensureReady().then(() => undefined, (reason: unknown) => reason as Error)
    expect(error?.message).toMatch(/ComfyUI is not running at http:\/\/127\.0\.0\.1:8188 and could not be started automatically \(Python interpreter not found/)
    expect(error?.message).toMatch(/Fix the ComfyUI launch settings in Settings → Plugins → Arya Image Gen, or start ComfyUI yourself, then retry/)
    expect(control.start).toHaveBeenCalledTimes(1)
    expect(logs.some(entry => entry.level === 'warn' && entry.message.includes('could not be started automatically'))).toBe(true)

    // The failed attempt is cleared, so the next call retries and succeeds.
    await expect(instance.ensureReady()).resolves.toMatchObject({ started: true })
    expect(control.start).toHaveBeenCalledTimes(2)
  })

  it('bounds the wait with a plain timeout message and keeps sharing the in-flight start', async () => {
    vi.useFakeTimers()
    const startGate = deferred<{ up: boolean }>()
    let up = false
    const control: ComfyUIServerControl = {
      status: vi.fn(async () => ({ up })),
      start: vi.fn(() => startGate.promise),
    }
    const { instance } = readiness({ control, timeoutMs: 1_000 })
    const first = instance.ensureReady()
    const assertion = expect(first).rejects.toThrow(/ComfyUI did not finish starting at http:\/\/127\.0\.0\.1:8188 within 1 s; it may still be starting. Try again in a moment./)
    await vi.advanceTimersByTimeAsync(1_000)
    await assertion
    expect(control.start).toHaveBeenCalledTimes(1)

    // A retry while the same start is still in flight joins it instead of spawning again.
    const retry = instance.ensureReady()
    retry.catch(() => {})
    await vi.advanceTimersByTimeAsync(1_000)
    expect(control.start).toHaveBeenCalledTimes(1)

    up = true
    startGate.resolve({ up: true })
    await vi.advanceTimersByTimeAsync(0)
    await expect(instance.ensureReady()).resolves.toEqual({ started: false, elapsedMs: 0 })
    expect(control.start).toHaveBeenCalledTimes(1)
  })

  it('never starts a remote endpoint and says so plainly', async () => {
    const control: ComfyUIServerControl = {
      status: vi.fn(async () => ({ up: false })),
      start: vi.fn(async () => ({ up: true })),
    }
    const { instance, logs } = readiness({ control, baseURL: 'http://192.168.1.20:8188' })
    await expect(instance.ensureReady()).rejects.toThrow(/That endpoint is remote — start ComfyUI on that machine/)
    expect(control.start).not.toHaveBeenCalled()
    expect(logs.some(entry => entry.level === 'warn')).toBe(true)
  })

  it('does not start when start-on-use is turned off, and says how to start it', async () => {
    const control: ComfyUIServerControl = {
      status: vi.fn(async () => ({ up: false })),
      start: vi.fn(async () => ({ up: true })),
    }
    const { instance } = readiness({ control, startOnUse: false })
    await expect(instance.ensureReady()).rejects.toThrow(/ComfyUI is not running at http:\/\/127\.0\.0\.1:8188\. Start it from Settings → Plugins → Arya Image Gen → Server → Start, then retry\./)
    expect(control.start).not.toHaveBeenCalled()
  })

  it('stops early when the tool call was already cancelled', async () => {
    const control: ComfyUIServerControl = {
      status: vi.fn(async () => ({ up: false })),
      start: vi.fn(async () => ({ up: true })),
    }
    const { instance } = readiness({ control })
    const controller = new AbortController()
    controller.abort(new Error('cancelled by user'))
    await expect(instance.ensureReady(controller.signal)).rejects.toThrow('cancelled by user')
    expect(control.status).not.toHaveBeenCalled()
    expect(control.start).not.toHaveBeenCalled()
  })
})

describe('ComfyUIServerManager start single-flight', () => {
  it('returns the same in-flight promise to a concurrent caller', async () => {
    const manager = new ComfyUIServerManager(
      () => comfyUIServerConfigOf({ comfyuiBaseURL: 'http://192.168.1.20:8188' }),
      () => {},
    )
    const first = manager.start()
    const second = manager.start()
    expect(second).toBe(first)
    await expect(first).rejects.toThrow(/remote/i)
  })
})
