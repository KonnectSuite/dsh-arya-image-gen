/** Values shared by the Host and browser Bundle faces. ComfyUI-only build. */
import type { ImageAttachmentRef, ImageMediaType } from '@deepseek-ai/dsh-attachment';
/** Browser route used by the generated-image card. */
export declare const IMAGE_ROUTE = "/plugins/dsh-image-gen/image";
/** Browser route that uploads user-picked images as DSH attachments. */
export declare const IMPORT_ROUTE = "/plugins/dsh-image-gen/import";
/** Browser route used for deleting generated images and workspace files. */
export declare const DELETE_ROUTE = "/plugins/dsh-image-gen/delete";
/** Same-origin route used by the browser image workbench. */
export declare const STUDIO_ROUTE = "/plugins/dsh-image-gen/studio";
/** Same-origin route for built-in prompt inspiration metadata and images. */
export declare const INSPIRATION_ROUTE = "/plugins/dsh-image-gen/inspiration";
/** Browser route used for saving generated images to workspace on demand. */
export declare const SAVE_WORKSPACE_ROUTE = "/plugins/dsh-image-gen/save-workspace";
/** Same-origin route that starts, stops, restarts, and probes the local ComfyUI server. */
export declare const COMFYUI_SERVER_ROUTE = "/plugins/dsh-image-gen/comfyui-server";
/** Deterministic progress job id for one chat tool call. */
export declare function progressJobIdForCall(callId: string): string;
/** Prefix for live job snapshots, previews, and cancellation. */
export declare const COMFYUI_PROGRESS_ROUTE = "/plugins/dsh-image-gen/progress";
/** Non-secret settings capability probe, available even when the host cannot serve a form. */
export declare const SETTINGS_HEALTH_ROUTE = "/plugins/dsh-image-gen/settings-health";
export interface SettingsHealth {
    settings: 'unavailable' | 'legacy' | 'live';
    liveSchema: boolean;
}
/** Browser route the workbench infinite canvas pushes live state through. */
export declare const CANVAS_STATE_ROUTE = "/plugins/dsh-image-gen/canvas-state";
/** Upload a selected canvas original to the host attachment store. */
export declare const CANVAS_ASSET_ROUTE = "/plugins/dsh-image-gen/canvas-asset";
/** Pre-flight the configured workflows against the running ComfyUI. */
export declare const CHECK_WORKFLOWS_ROUTE = "/plugins/dsh-image-gen/check-workflows";
/**
 * Model-facing tool names this Bundle registers.
 *
 * Single source of truth: the registrations below use these values, and the
 * Arya Image agent preset sees them as this bundle's host-wide tools, so the
 * names cannot drift.
 */
export declare const IMAGE_TOOL_NAMES: {
    readonly generateImage: "generate_image";
    readonly generateImages: "generate_images";
    readonly editImage: "edit_image";
    readonly findInspiration: "find_inspiration";
    readonly importReference: "import_reference_image";
    readonly listWorkflows: "list_workflows";
    readonly canvasState: "canvas_state";
    readonly viewCanvas: "view_canvas";
};
/** Every image tool name, in registration order. */
export declare const IMAGE_TOOL_NAME_LIST: readonly string[];
/** Name of the always-visible loader tool that admits the deferred image tools. */
export declare const IMAGE_LOADER_TOOL_NAME = "image_tools";
/** Image tools that stay registered for every session without calling the loader. */
export declare const IMAGE_ANCHOR_TOOL_NAMES: readonly string[];
/** Image tools admitted per Agent by image_tools, an image skill, or a resumed header. */
export declare const IMAGE_GATED_TOOL_NAMES: readonly string[];
/** Skill names whose successful load admits the gated image tools. */
export declare const IMAGE_ACTIVATION_SKILLS: readonly string[];
/** One-line summaries used by the image_tools catalogue and description (each under 160 chars). */
export declare const IMAGE_GATED_TOOL_SUMMARIES: Readonly<Record<string, string>>;
/** Coarse model-facing kind of one shape on the workbench infinite canvas. */
export type CanvasNodeKind = 'image' | 'draw' | 'text' | 'note' | 'geo' | 'arrow' | 'frame' | 'other';
/** Every accepted canvas node kind, for validating untrusted pushes. */
export declare const CANVAS_NODE_KINDS: readonly CanvasNodeKind[];
/**
 * Cap on the selection identity list: the client trims `selection.items` to
 * this size and the canvas-state route rejects pushes carrying more, so the
 * two ends can never drift apart.
 */
export declare const CANVAS_MAX_SELECTION_ITEMS = 16;
/**
 * Cap on the node inventory: the client trims `nodes` to this size and the
 * canvas-state route rejects pushes carrying more, so the two ends can never
 * drift apart. Sized to keep the model-facing digest compact.
 */
export declare const CANVAS_MAX_NODES = 48;
/** Same shared-cap contract as CANVAS_MAX_NODES, for the selection kind list. */
export declare const CANVAS_MAX_SELECTION_KINDS = 8;
/**
 * Cap on the generation prompt copied onto canvas image shapes and into the
 * model-facing summaries. The landing path truncates to this and the
 * canvas-state route rejects longer values, so the two ends can never drift.
 * The gallery keeps the full prompt; this is only the canvas-side digest view.
 */
export declare const CANVAS_MAX_PROMPT_CHARS = 120;
/** One shape on the workbench infinite canvas, summarized for the model. */
export interface CanvasNodeSummary {
    kind: CanvasNodeKind;
    /** Gallery id when the shape is a generated image landed from the bus. */
    galleryId?: string;
    /** Conversation attachment id for generated images; edit_image can target it directly. */
    attachmentId?: string;
    /** Complete host reference; remains usable after switching conversations. */
    attachment?: ImageAttachmentRef;
    /** Human-facing label: image name, geo variant, or similar. */
    name?: string;
    width?: number;
    height?: number;
    /** Short text preview for text-bearing shapes. */
    text?: string;
    /**
     * Truncated generation prompt for landed generated images: the model can
     * reproduce or precisely vary a canvas image instead of guessing from pixels.
     */
    prompt?: string;
    /** Provider id (always "comfyui" in this build) the landed image was generated with. */
    provider?: string;
    /** ComfyUI workflow label the landed image was generated with. */
    model?: string;
}
/** What is currently selected on the canvas. */
export interface CanvasSelectionSummary {
    count: number;
    kinds: readonly CanvasNodeKind[];
    /**
     * Capped identity list of the selected shapes, using the same summary shape
     * as canvas nodes: the model learns WHICH images or strokes are selected
     * (name, attachment id, dimensions), not just how many. Without this, two
     * selections of the same size and kind are indistinguishable.
     */
    items?: readonly CanvasNodeSummary[];
}
/**
 * One live state push from a browser tldraw instance of the workbench canvas.
 * The browser owns the canvas; the host keeps only this compact mirror, so
 * the conversation agent can reason about (and look at) what the user sees.
 */
export interface CanvasStatePush {
    /** Tldraw editor id; distinguishes simultaneously mounted canvases. */
    clientInstance: string;
    /** False on the final push right before a canvas unmounts. */
    connected: boolean;
    /** Total shape count on the current page (the node list may be capped). */
    nodeCount: number;
    /** Capped shape inventory, capped client-side before transport. */
    nodes?: readonly CanvasNodeSummary[];
    selection?: CanvasSelectionSummary;
    /**
     * PNG data-URL screenshot of the current selection, pushed whenever a
     * selection settles. It shows the selection as it looks on the canvas —
     * including annotations drawn over generated images — so the model sees the
     * live canvas state, not just the original conversation attachment.
     */
    selectionImage?: string;
    /** Changes whenever the selection or its contents change. */
    selectionRevision?: string;
    selectionStatus?: 'preparing' | 'ready' | 'error';
    selectionError?: string;
    /** Monotonic per mounted editor, including its final disconnect. */
    sequence?: number;
    updatedAt: number;
}
/** Namespace persisted through DSH Settings. */
export declare const IMAGE_GENERATION_NAMESPACE = "image-generation";
/**
 * Loader entry id of this plugin's composition entry (see cordis.patch.yml).
 * DSH 0.1.7 serves a plugin's settings under its entry id as the namespace,
 * so browser-side reads/writes bind `configForms` to this id.
 */
export declare const IMAGE_GENERATION_ENTRY_ID = "image-gen";
/** The only provider: diffusion through ComfyUI. */
export declare const IMAGE_PROVIDERS: readonly ["comfyui"];
export type ImageProvider = typeof IMAGE_PROVIDERS[number];
/** Providers the browser workbench drives as workflows: ComfyUI only. */
export declare const STUDIO_PROVIDERS: readonly ["comfyui"];
export type StudioProvider = typeof STUDIO_PROVIDERS[number];
/** True when the provider is selectable in the workflow workbench. */
export declare function isStudioProvider(provider: ImageProvider): provider is StudioProvider;
/** Display name per provider, for status lines and provenance. */
export declare const PROVIDER_DISPLAY_NAMES: Record<ImageProvider, string>;
/** One selectable option exposed by a provider profile. */
export interface StudioOption {
    value: string;
    label: string;
}
/**
 * Browser-safe workbench profile. One profile is emitted per imported ComfyUI
 * workflow: `model` carries the workflow name, so the model picker doubles as
 * the workflow picker. Ratio/quality pickers stay empty — the workflow itself
 * defines the canvas size — and the client hides those selects when the option
 * lists are empty.
 */
export interface StudioProviderProfile {
    provider: StudioProvider;
    label: string;
    /** Workflow name this profile runs. */
    model: string;
    /** All imported workflows; the model picker lists them. */
    modelOptions: StudioOption[];
    configured: boolean;
    supportsEditing: boolean;
    ratioOptions: StudioOption[];
    qualityOptions: StudioOption[];
    defaultRatio: string;
    defaultQuality: string;
    /** Role the workflow runs as, so the workbench can filter by mode. */
    role?: ComfyUIWorkflowRole;
    /** Numeric parameters this workflow accepts through placeholders. */
    params?: {
        width: boolean;
        height: boolean;
        steps: boolean;
        cfg: boolean;
    };
    /** Canvas presets offered when the workflow accepts width/height. */
    sizePresets?: {
        id: string;
        label: string;
        width: number;
        height: number;
    }[];
    /** Size the workflow bakes when it has no size placeholders. */
    bakedSize?: {
        width: number;
        height: number;
    };
    /** Compatibility fields: ComfyUI profiles never carry these values. */
    channel?: string;
    editModel?: string;
    defaultResolution?: string;
    defaultGenerationQuality?: string;
    resolutionOptions?: Record<string, StudioOption[]>;
    generationQualityOptions?: StudioOption[];
}
export declare function studioModelOptionsForMode(profile: StudioProviderProfile, _mode?: 'generate' | 'edit'): StudioOption[];
/** The workflow a profile runs in either mode; ComfyUI has one model per workflow. */
export declare function studioModelForMode(profile: StudioProviderProfile, _mode?: 'generate' | 'edit'): string;
/** Identifier for one workbench target; ComfyUI registers one row per workflow. */
export declare function studioTargetKey(provider: string, channel?: string): string;
/** ComfyUI has no subscription channels. */
export declare function isSubscriptionProvider(_provider: string): boolean;
/** How a mode's watermark control should render; ComfyUI never offers one. */
export type StudioWatermark = 'default' | 'on' | 'off' | 'auto';
export declare const STUDIO_WATERMARK_VALUES: readonly StudioWatermark[];
export interface WatermarkCapability {
    status: 'supported' | 'unsupported' | 'unknown';
    values?: readonly StudioWatermark[];
}
/** ComfyUI workflows embed no watermark parameter, so the control stays hidden. */
export declare function studioWatermarkCapability(_profile?: StudioProviderProfile, _mode?: 'generate' | 'edit'): WatermarkCapability;
/** Upstream default quality value used by compatibility pickers. */
export declare const PROVIDER_DEFAULT_QUALITY = "auto";
/**
 * Choose the workflow a mode should use without asking the user. Image-to-image
 * only considers edit-capable workflows; a remembered choice wins when it is
 * compatible, otherwise the first compatible workflow applies.
 */
export declare function pickStudioWorkflow(profiles: readonly StudioProviderProfile[], mode: 'generate' | 'edit', preferred?: string): StudioProviderProfile | undefined;
/** Lightweight workspace description exposed to the client for scoping. */
export interface StudioWorkspaceInfo {
    workspaceId: string;
    path: string;
    title: string;
    sessionIds: string[];
}
/** Read capability state for the workbench without exposing secrets. */
export interface StudioConfigResponse {
    providers: StudioProviderProfile[];
    activeProvider: StudioProvider;
    /** Workflow the workbench preselects. */
    activeWorkflow?: string;
    workspaceRoot?: string | undefined;
    workspaces?: StudioWorkspaceInfo[] | undefined;
}
/** A browser-uploaded reference image used for one editing request. */
export interface StudioEncodedReference {
    mediaType: ImageMediaType;
    data: string;
    name?: string;
}
/** A durable image reference selected from the existing gallery. */
export interface StudioAttachmentReference {
    attachment: ImageAttachmentRef;
}
export type StudioReference = StudioEncodedReference | StudioAttachmentReference;
/** One browser workbench generation or editing request. */
export interface StudioGenerateRequest {
    mode: 'generate' | 'edit';
    provider: StudioProvider;
    /** Workflow name to run; must be one of the profile's modelOptions. */
    model: string;
    prompt: string;
    /** Client-generated job id used to follow live progress for this request. */
    jobId?: string | undefined;
    reference?: StudioReference;
    references?: StudioReference[];
    count?: number | undefined;
    workspaceRoot?: string | undefined;
    /** Numeric parameters, accepted only when the chosen workflow declares them. */
    width?: number | undefined;
    height?: number | undefined;
    steps?: number | undefined;
    cfg?: number | undefined;
    /** Compatibility fields accepted from older clients and ignored by ComfyUI. */
    channel?: string;
    ratio?: string;
    quality?: string;
    resolution?: string;
    generationQuality?: string;
    watermark?: StudioWatermark;
}
/** One individual generated image item in a workbench batch. */
export interface StudioGeneratedItem {
    attachment: ImageAttachmentRef;
    output: string;
    savedTo?: string | undefined;
    seed?: number;
    /** ComfyUI workflow that produced this image. */
    workflow?: string;
    /** Timing split and provenance from the ComfyUI job. */
    queueMs?: number;
    execMs?: number;
    totalMs?: number;
    queueAhead?: number;
    comfyVersion?: string;
}
/** One completed workbench request. */
export interface StudioGenerateResponse extends StudioGeneratedItem {
    provider: StudioProvider;
    model: string;
    prompt: string;
    createdAt: number;
    elapsedMs: number;
    items?: StudioGeneratedItem[] | undefined;
    requestedCount?: number | undefined;
    failedCount?: number | undefined;
    errors?: Array<{
        index: number;
        message: string;
    }> | undefined;
    /** Compatibility field; ComfyUI runs no named channel. */
    channel?: string;
}
/** Default endpoints and base URLs. */
export declare const DEFAULT_COMFYUI_BASE_URL = "http://127.0.0.1:8188";
export declare const DEFAULT_COMFYUI_TIMEOUT_MS = 300000;
export declare const DEFAULT_COMFYUI_START_TIMEOUT_MS = 180000;
export declare const DEFAULT_COMFYUI_WORKFLOW_LABEL = "API workflow";
export declare const MAX_COMFYUI_WORKFLOW_BYTES: number;
/**
 * Local launch values are intentionally empty: the server layout differs per
 * machine, and a prefilled path from another computer is worse than none.
 */
export declare const DEFAULT_COMFYUI_PYTHON_EXE = "";
export declare const DEFAULT_COMFYUI_SERVER_DIR = "";
export declare const DEFAULT_COMFYUI_EXTRA_ARGS = "--listen 127.0.0.1 --disable-auto-launch";
/** True when the endpoint points at this machine, so process controls apply. */
export declare function isLocalComfyUIEndpoint(baseURL: string): boolean;
/** Parse the optional custom request headers (JSON object of strings). */
export declare function parseComfyUIHeaders(value: string | undefined): Record<string, string>;
/**
 * Escape double braces before text reaches a system-prompt context: AryaCode
 * 0.2 fails a turn when it sees an unknown {{variable}}.
 */
export declare function safePromptText(value: string): string;
/** Resolve a ComfyUI API path against the configured base URL, keeping any subpath. */
export declare function comfyUIEndpointURL(baseURL: string, path: string): URL;
/** What a workflow is used for; auto-detected from `{{image}}` unless overridden. */
export type ComfyUIWorkflowRole = 'text-to-image' | 'image-to-image';
/** Generation parameters a workflow may expose through numeric placeholders. */
export interface ComfyUIGenerationParams {
    width?: number;
    height?: number;
    steps?: number;
    cfg?: number;
}
/** Which parameters one workflow exposes, plus the size it bakes when fixed. */
export interface ComfyUIWorkflowCapabilities {
    role: ComfyUIWorkflowRole;
    placeholders: {
        width: boolean;
        height: boolean;
        steps: boolean;
        cfg: boolean;
        resolution?: boolean;
    };
    bakedSize?: {
        width: number;
        height: number;
    };
}
/**
 * Canvas presets offered wherever a workflow accepts width/height.
 *
 * They mirror the sizes the Qwen Turbo graphs ship with, so one templated
 * workflow replaces the square/portrait/wide trio.
 */
export declare const COMFYUI_SIZE_PRESETS: readonly {
    id: string;
    label: string;
    width: number;
    height: number;
}[];
/**
 * Read a workflow's role, adjustable parameters and baked size from its JSON.
 *
 * Browser-safe and total: malformed JSON yields a text-to-image workflow with
 * no adjustable parameters, so the settings card can describe a broken import
 * instead of throwing while rendering.
 *
 * @param json - API-format workflow JSON.
 * @returns detected capabilities.
 */
export declare function describeWorkflowJson(json: string): ComfyUIWorkflowCapabilities;
/** One named ComfyUI API-format workflow imported through settings. */
export interface ComfyUIWorkflowEntry {
    /** Unique human-readable label; used as the result model and by tool calls. */
    name: string;
    /** API-format workflow JSON with {{prompt}} / {{seed}} and optional {{image}} placeholders. */
    json: string;
    /** Optional preset prepended to the user prompt on every call of this workflow. */
    presetPrompt?: string;
    /** Explicit role; omitted means it is detected from the JSON. */
    role?: ComfyUIWorkflowRole;
}
/**
 * The role a workflow runs as.
 *
 * A workflow that declares `{{image}}` cannot run without a source image, so it
 * is image-to-image; everything else is text-to-image. An explicit role wins,
 * which is how a workflow can be reclassified without editing its JSON.
 *
 * @param entry - workflow entry.
 * @returns the role it should appear under.
 */
export declare function resolveWorkflowRole(entry: ComfyUIWorkflowEntry): ComfyUIWorkflowRole;
/** Workflows belonging to one role, in import order. */
export declare function workflowsByRole(entries: readonly ComfyUIWorkflowEntry[], role: ComfyUIWorkflowRole): ComfyUIWorkflowEntry[];
/**
 * The workflow generation or editing should use without an explicit choice.
 *
 * Each role has its own remembered selection. The legacy single active workflow
 * still seeds the text-to-image slot, so existing configs keep generating.
 *
 * @param source - workflow settings.
 * @param role - which role is asking.
 * @returns the active entry for that role, or undefined.
 */
export declare function activeWorkflowForRole(source: ComfyUIWorkflowSource, role: ComfyUIWorkflowRole): ComfyUIWorkflowEntry | undefined;
/** One workflow as the agent sees it when choosing deliberately. */
export interface WorkflowCatalogEntry {
    name: string;
    role: ComfyUIWorkflowRole;
    /** Which parameters a call may set. */
    adjustable: {
        width: boolean;
        height: boolean;
        steps: boolean;
        cfg: boolean;
    };
    /** Size the workflow bakes when it takes no size parameters. */
    bakedSize?: {
        width: number;
        height: number;
    };
    /** True when this is the workflow a role would pick without naming one. */
    active: boolean;
}
/**
 * Describe every configured workflow for the model, with which one each role
 * would pick by default.
 *
 * This is what lets the agent choose a workflow on purpose instead of relying on
 * whatever the last session left active.
 *
 * @param source - workflow settings.
 * @returns one entry per workflow, in configured order.
 */
export declare function describeWorkflowCatalog(source: ComfyUIWorkflowSource): WorkflowCatalogEntry[];
/** Raw ComfyUI workflow fields as persisted through DSH Settings. */
export interface ComfyUIWorkflowSource {
    /** Named workflows managed by the Web settings page. */
    comfyuiWorkflows?: readonly ComfyUIWorkflowEntry[];
    /** Name of the entry ComfyUI calls use by default. */
    comfyuiActiveWorkflow?: string;
    /** Active workflow for generation. */
    comfyuiActiveTextWorkflow?: string;
    /** Active workflow for image-to-image editing. */
    comfyuiActiveEditWorkflow?: string;
    /** Legacy single-workflow storage; synced to the active entry for downgrades. */
    comfyuiWorkflowJson?: string;
    comfyuiWorkflowName?: string;
}
/** Named workflows, falling back to the legacy single-workflow fields when the list is empty. */
export declare function resolveComfyUIWorkflows(source: ComfyUIWorkflowSource): ComfyUIWorkflowEntry[];
/** The workflow ComfyUI calls use by default: the configured active name, else the first entry. */
export declare function activeComfyUIWorkflow(source: ComfyUIWorkflowSource): ComfyUIWorkflowEntry | undefined;
/** Derive a workflow label that does not collide with the given existing names. */
export declare function uniqueComfyUIWorkflowName(name: string, existing: readonly string[]): string;
/**
 * Combine a workflow's preset with the user prompt: preset first, user second,
 * joined by one comma — never doubled when the preset already ends in a
 * separator, and reduced to the non-empty side when the other is blank.
 */
export declare function mergeComfyUIPrompt(preset: string | undefined, user: string): string;
/** How the plugin starts this machine's ComfyUI. */
export declare const COMFYUI_LAUNCH_MODES: readonly ["auto", "scheduled-task", "process"];
export type ComfyUILaunchMode = typeof COMFYUI_LAUNCH_MODES[number];
/** Windows scheduled task the plugin looks for, the name the tray helper uses. */
export declare const DEFAULT_COMFYUI_TASK_NAME = "ComfyUI";
/** Local ComfyUI server lifecycle state, surfaced through the server route. */
export interface ComfyUIServerStatus {
    /** Up when /system_stats answered; independent of who launched the process. */
    up: boolean;
    /** True when this plugin process launched (and can stop) the server. */
    managed: boolean;
    /** Python PIDs whose command line runs ComfyUI main.py on the configured port. */
    pids: number[];
    /** ComfyUI version reported by /system_stats, when up. */
    version?: string;
    pythonVersion?: string;
    /** First device line, e.g. "cuda:0 (NVIDIA GeForce RTX 4090)". */
    device?: string;
    vramFreeBytes?: number;
    vramTotalBytes?: number;
    baseUrl: string;
    /** True while a start/stop transition is in flight. */
    busy: boolean;
    /** Launch path the settings asked for. */
    launchMode: ComfyUILaunchMode;
    /** Launch path actually used for this machine (auto resolves to one of the others). */
    effectiveLaunch: 'scheduled-task' | 'process' | 'external';
    /** Scheduled task name the plugin looks for. */
    taskName: string;
    /** State the Task Scheduler reports, when the task exists. */
    taskState?: string;
    /** Why the launch path resolved the way it did, for the card to show. */
    launchHint: string;
}
