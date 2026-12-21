/**
 * Start-on-use readiness for the configured ComfyUI server.
 *
 * A generation call used to fail with a raw connection error when ComfyUI was
 * not running: only the UI Start button and the optional boot-time auto-start
 * ever called the server manager. This module makes the first generate/edit
 * call check the endpoint and, for a local endpoint with start-on-use enabled,
 * start ComfyUI once.
 *
 * Design points:
 * - Single flight: concurrent tool calls share one start promise, so two
 *   prompts in one batch never spawn two servers.
 * - Bounded: the wait rejects after the configured timeout with a plain
 *   message; the in-flight start keeps running to its own bound and is reused
 *   by a later call instead of being started again.
 * - Honest: `ensureReady()` resolves only when `/system_stats` answered, and
 *   every failure is logged and turned into a short sentence naming the next
 *   step. A remote endpoint is never started from this machine.
 * - Readiness is not registration: loading a tool or calling `image_tools`
 *   never touches this path; only an actual generate/edit call does.
 */
import { DEFAULT_COMFYUI_START_TIMEOUT_MS, isLocalComfyUIEndpoint } from './shared.js'

/** The slice of ComfyUIServerManager this module uses. */
export interface ComfyUIServerControl {
  /** Probe the endpoint; `up` is true only when `/system_stats` answered. */
  status(): Promise<{ up: boolean }>
  /** Start the local server and wait up to `timeoutMs` for it to answer. */
  start(timeoutMs?: number): Promise<{ up: boolean }>
}

/** Live configuration and observability for one readiness instance. */
export interface ComfyUIReadinessDeps {
  /** Configured ComfyUI endpoint. */
  baseURL: () => string
  /** Whether a down local endpoint is started on first use. */
  startOnUse: () => boolean
  /** Bound on how long one caller waits for a start, in milliseconds. */
  timeoutMs: () => number
  control: ComfyUIServerControl
  log?: (level: 'info' | 'warn', message: string) => void
  now?: () => number
}

/** Outcome of `ensureReady()`: whether this call started the server. */
export interface ComfyUIReadinessResult {
  started: boolean
  elapsedMs: number
}

/** Default bound when a caller supplies none: the shared 180 s start timeout. */
const MIN_TIMEOUT_MS = 1_000
const MAX_TIMEOUT_MS = 600_000

function boundedTimeout(value: number | undefined): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return DEFAULT_COMFYUI_START_TIMEOUT_MS
  return Math.min(MAX_TIMEOUT_MS, Math.max(MIN_TIMEOUT_MS, Math.round(value)))
}

/** Keep a failure reason to one short line of plain text. */
function shortReason(error: unknown): string {
  const text = error instanceof Error ? error.message : String(error)
  return text.replace(/\s+/g, ' ').trim().slice(0, 400)
}

/** Reject with the caller's abort reason when the signal is already aborted. */
function throwIfAborted(signal: AbortSignal | undefined): void {
  if (signal?.aborted === true) {
    const reason: unknown = signal.reason
    throw reason instanceof Error ? reason : new Error('The ComfyUI start wait was cancelled.')
  }
}

/** Race one promise against a timer and an optional abort signal. */
function waitBounded<T>(promise: Promise<T>, timeoutMs: number, timeoutMessage: string, signal?: AbortSignal): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    let settled = false
    const finish = (fn: () => void): void => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      signal?.removeEventListener('abort', onAbort)
      fn()
    }
    const onAbort = (): void => {
      finish(() => {
        try { throwIfAborted(signal) } catch (error: unknown) { reject(error instanceof Error ? error : new Error('The ComfyUI start wait was cancelled.')) }
      })
    }
    const timer = setTimeout(() => { finish(() => { reject(new Error(timeoutMessage)) }) }, timeoutMs)
    timer.unref?.()
    signal?.addEventListener('abort', onAbort, { once: true })
    promise.then(
      value => { finish(() => { resolve(value) }) },
      (error: unknown) => { finish(() => { reject(error instanceof Error ? error : new Error(String(error))) }) },
    )
  })
}

export class ComfyUIReadiness {
  /** The single in-flight start shared by every concurrent caller. */
  private pending: Promise<{ up: boolean }> | undefined

  constructor(private readonly deps: ComfyUIReadinessDeps) {}

  /**
   * Make sure ComfyUI answers before a generation call starts.
   *
   * @param signal - the tool call's cancellation signal.
   * @returns whether this call started the server, and how long it waited.
   * @throws Error with a plain, actionable message when the server is down and
   *   cannot be started (remote endpoint, start-on-use off, start failed, timeout).
   */
  async ensureReady(signal?: AbortSignal): Promise<ComfyUIReadinessResult> {
    const baseURL = this.deps.baseURL()
    throwIfAborted(signal)
    const status = await this.deps.control.status()
    throwIfAborted(signal)
    if (status.up) return { started: false, elapsedMs: 0 }

    if (!isLocalComfyUIEndpoint(baseURL)) {
      const message = `ComfyUI is not reachable at ${baseURL}. That endpoint is remote — start ComfyUI on that machine or check the endpoint in Settings → Plugins → Arya Image Gen, then retry.`
      this.deps.log?.('warn', `dsh-image-gen: ${message}`)
      throw new Error(message)
    }
    if (!this.deps.startOnUse()) {
      const message = `ComfyUI is not running at ${baseURL}. Start it from Settings → Plugins → Arya Image Gen → Server → Start, then retry.`
      this.deps.log?.('warn', `dsh-image-gen: ${message}`)
      throw new Error(message)
    }

    const timeoutMs = boundedTimeout(this.deps.timeoutMs())
    const seconds = Math.max(1, Math.round(timeoutMs / 1000))
    const startedAt = this.deps.now?.() ?? Date.now()

    let pending = this.pending
    if (pending === undefined) {
      this.deps.log?.('info', `dsh-image-gen: ComfyUI is not running at ${baseURL}; starting it on first use (timeout ${String(seconds)} s).`)
      pending = Promise.resolve(this.deps.control.start(timeoutMs))
      this.pending = pending
      const clear = (): void => { if (this.pending === pending) this.pending = undefined }
      pending.then(clear, clear)
    }

    let started: { up: boolean }
    try {
      started = await waitBounded(
        pending,
        timeoutMs,
        `ComfyUI did not finish starting at ${baseURL} within ${String(seconds)} s; it may still be starting. Try again in a moment.`,
        signal,
      )
    } catch (error: unknown) {
      if (signal?.aborted === true) throwIfAborted(signal)
      const reason = shortReason(error)
      const message = /^ComfyUI did not finish starting/.test(reason)
        ? reason
        : `ComfyUI is not running at ${baseURL} and could not be started automatically (${reason}). Fix the ComfyUI launch settings in Settings → Plugins → Arya Image Gen, or start ComfyUI yourself, then retry.`
      this.deps.log?.('warn', `dsh-image-gen: ${message}`)
      throw new Error(message)
    }
    if (started?.up === false) {
      const message = `ComfyUI started but did not answer at ${baseURL}. Check the ComfyUI log, then retry.`
      this.deps.log?.('warn', `dsh-image-gen: ${message}`)
      throw new Error(message)
    }
    const elapsedMs = Math.max(0, (this.deps.now?.() ?? Date.now()) - startedAt)
    this.deps.log?.('info', `dsh-image-gen: ComfyUI is ready at ${baseURL} (started in ${(elapsedMs / 1000).toFixed(1)} s).`)
    return { started: true, elapsedMs }
  }
}
