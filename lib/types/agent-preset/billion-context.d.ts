/**
 * billion-context's compaction gate, as this bundle can observe it.
 *
 * `billion-context` ("bili") is an HTTP proxy plus a DSH plugin bundle that
 * compresses the outgoing model request. It owns the context lane when it runs,
 * so an Arya preset that mounts its own summarizer would put two compressors on
 * one history. bili enforces that for the shipped presets by disabling the
 * `@deepseek-ai/dsh-compaction-basic` and `@deepseek-ai/dsh-command-compact`
 * rows by package name; the Arya Image preset mounts the same stock rows, and
 * this module is how the definition learns to stand down instead.
 *
 * Two facts must BOTH hold before the preset stands down:
 *
 *   1. `ctx.get('biliBasicCompactionPolicy')` resolves - the service bili's
 *      always-on `bili-compaction-gate` entry publishes;
 *   2. `globalThis.__BILI_DSH_COMPACTION_VERDICT__ === 'active'` - the verdict
 *      `bili-native`'s `apply()` declares once its plan keeps the lane owned.
 *
 * Neither is a published contract. `biliBasicCompactionPolicy` is an internal
 * service name and the verdict is a global convention between two bili entries,
 * so every reference here is wrapped in a constant, absence is fail-open (the
 * stock rows run), and the warning is one line, never a throw.
 *
 * This is a DEFINITION-TIME stand-down, not an `internal/config` overlay. The
 * overlay bili registers at load time walks resolved entry configs; a preset
 * registered through the Host's `agentPresets.register()` is not an entry, so
 * that overlay cannot reach it. The definition reads the gate once, just before
 * it is built, which is also the only place a row can be written `disabled`.
 *
 * Timing: when bili is expected but its gate has not published yet, wait 25 ms
 * per tick for up to 2000 ms. Once the service appears, allow 500 ms for the
 * `active` verdict. Timeout, a missing service or an inactive verdict all mean
 * "keep the stock rows", with one warning, because a double compressor is better
 * than silently disabling compaction when bili is not actually compressing.
 *
 * @module @aryacode/dsh-arya-image-gen/agent-preset/billion-context
 */
/** The service bili's always-on gate entry publishes. Internal; bili 0.1.212. */
export declare const BILI_GATE_SERVICE = "biliBasicCompactionPolicy";
/** The process-global verdict bili-native sets when it owns the context lane. */
export declare const BILI_VERDICT_GLOBAL = "__BILI_DSH_COMPACTION_VERDICT__";
/** The only verdict value that means bili is compressing this process. */
export declare const BILI_VERDICT_ACTIVE = "active";
/** The bundle package name that marks bili as installed in the profile. */
export declare const BILI_BUNDLE_NAME = "billion-context";
/**
 * Environment variables that name an attach-mode proxy. A launcher (`bili dsh`)
 * or an explicit attach owns routing this way, which means bili is compressing
 * even when the bundle is not listed in the profile.
 */
export declare const BILI_ATTACH_ENV: readonly string[];
/**
 * Environment kill switches bili itself honors (`=== '0'`): with either set,
 * `bili-native` plans `mode: "off"`, never declares the verdict, and hands the
 * lane back to stock DSH compaction.
 */
export declare const BILI_KILL_ENV: readonly string[];
/**
 * Environment variable that stands the native plugin down whenever it is
 * defined at all (bili reads `!== undefined`, not a boolean value).
 */
export declare const BILI_REWRITES_ENV = "BILI_PROVIDER_REWRITES";
/** Poll cadence and the two waits, in milliseconds. */
export declare const BILI_TIMING: Readonly<{
    pollMs: 25;
    gateMs: 2000;
    verdictMs: 500;
}>;
/** The one warning logged when bili is expected but its gate never latched. */
export declare const BILI_STAND_DOWN_WARNING = "billion-context is installed but its compaction gate did not become active; keeping the Arya Image stock compaction rows mounted";
/** The logger slice this module uses. */
export interface BiliLogger {
    info?: (message: string) => void;
    warn?: (message: string) => void;
}
/** The host surface this module reads. */
export interface StandDownHost {
    /** Reads an optional host service; a missing service reads as undefined. */
    get(serviceName: string): unknown;
    /** Logger for the stand-down decision. */
    logger?: BiliLogger;
}
/** The two waits and the poll cadence, in milliseconds. */
export interface BiliTiming {
    pollMs?: number;
    gateMs?: number;
    verdictMs?: number;
}
/** Facts and test seams for {@link resolveStandDown}; production passes none. */
export interface StandDownOptions {
    /** Host profile facts; defaults to the `profileContext` service. */
    profileContext?: unknown;
    /** Environment to read; defaults to `process.env`. */
    env?: Readonly<Record<string, string | undefined>>;
    /** Object carrying the verdict global; defaults to `globalThis`. */
    scope?: unknown;
    /** Wait between polls; defaults to a real timer. */
    sleep?: (milliseconds: number) => Promise<unknown>;
    /** Poll cadence and wait budgets. */
    timing?: BiliTiming;
}
/**
 * Whether bili's own kill switches say the native plugin is off.
 *
 * Mirrors `planNativeDsh()` in bili's `dist/agent/dsh-native.js`: the two
 * switches are compared with `=== '0'`, and a DEFINED `BILI_PROVIDER_REWRITES`
 * is enough (console/value irrelevant).
 *
 * @param env - environment to read; defaults to `process.env`.
 * @returns true when bili cannot be compressing this process.
 */
export declare function isBiliKillSwitched(env?: Readonly<Record<string, string | undefined>>): boolean;
/**
 * Whether this process should expect bili to own compaction.
 *
 * Three signals, in bili's own precedence: kill switches first (they outrank
 * the attach variables in `planNativeDsh`), then an attach-mode proxy from the
 * environment, then the mounted profile's startup bundles, then the parsed
 * `--patch` overlays.
 *
 * A profile that simply lists `billion-context` in `dsh.profile.bundles` is the
 * common case: the bundle layer mounts the gate entry whether or not
 * `bili-native` is enabled, so the negative case still has to be detected
 * through the kill switches rather than the bundle.
 *
 * @param profileContext - the Host's `profileContext` service, or anything else.
 * @param env - environment to read; defaults to `process.env`.
 * @returns true when bili is expected to compress this process.
 */
export declare function isBiliExpected(profileContext: unknown, env?: Readonly<Record<string, string | undefined>>): boolean;
/**
 * Whether bili-native declared this process's lane owned.
 *
 * @param scope - the global scope to read; `globalThis` by default.
 * @returns true for the exact `'active'` verdict.
 */
export declare function isBiliVerdictActive(scope?: unknown): boolean;
/**
 * Whether the definition should disable its two stock compaction summary rows.
 *
 * Call this once, immediately before building a preset definition, and pass the
 * result as `standDownCompaction`. The function never rejects and never throws:
 * any unexpected failure resolves to `false` (keep the rows), because a
 * duplicate summarizer is recoverable and a silently missing one is not.
 *
 * @param host - the feature's context surface (only `get` and `logger` are read).
 * @param options - test seams; production passes none.
 * @returns true only when bili's gate service exists AND its verdict is `active`.
 */
export declare function resolveStandDown(host: StandDownHost, options?: StandDownOptions): Promise<boolean>;
