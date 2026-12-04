/** The preset id sessions record in their header. */
export declare const ARYA_IMAGE_PRESET_ID = "arya-image";
/** The name the preset picker shows. */
export declare const ARYA_IMAGE_PRESET_NAME = "Arya Image";
/** One line under the name in the picker. */
export declare const ARYA_IMAGE_PRESET_DESCRIPTION = "Image work with the image tools and a small core tool set; everything else stays out of the prompt.";
/** Sort position right after Arya Standard (2), where the image work belongs. */
export declare const ARYA_IMAGE_PRESET_ORDER = 2.5;
/** Row id of the tool-mask row inside the preset. */
export declare const ARYA_IMAGE_TOOLSET_ROW_ID = "arya-image-toolset";
/** Package subpath the tool-mask row mounts. */
export declare const ARYA_IMAGE_TOOLSET_MODULE = "@aryacode/dsh-arya-image-gen/agent-toolset";
/** One plugin row in a preset definition. */
export interface PresetRow {
    id: string;
    name: string;
    config?: unknown;
    disabled?: boolean;
    /** Marks a nested `cordis:group` row whose `config` is its child rows. */
    group?: boolean;
    /** Services the group provides in its own realm. */
    isolate?: Record<string, true | string>;
}
/** The definition shape `agentPresets.register()` accepts. */
export interface AgentPresetDefinition {
    id: string;
    name: string;
    description: string;
    order: number;
    plugins: PresetRow[];
}
/**
 * The host tools an image session keeps beside the image tools.
 *
 * `working_directory` is absent from the preset's rows: the host mounts it
 * globally, so the mask is what keeps it.
 *
 * @param platform - `process.platform` value of the host.
 * @returns the global tool names the mask keeps.
 */
export declare function coreToolNames(platform: string): readonly string[];
/**
 * The allow list handed to the mask row: the image tools plus the core set.
 *
 * @param platform - `process.platform` value of the host.
 * @returns the global tool names the mask keeps.
 */
export declare function agentPresetAllowList(platform: string): string[];
/**
 * The rows that give the session its tools.
 *
 * The working set is deliberately small: an image session that also carries
 * goals, skills, plan mode, delegation, scheduling and a todo list spends
 * prompt budget and decision space on tools it will not use. The compaction
 * group stays - it mounts no tools, and it keeps the session's summarization
 * and the billion-context stand-down working.
 *
 * @param platform - `process.platform` value of the host.
 * @param standDownCompaction - whether billion-context owns compaction, so the
 *   stock summary rows must not run beside it.
 * @returns the rows, in mount order.
 */
export declare function presetToolRows(platform: string, standDownCompaction?: boolean): PresetRow[];
/**
 * Build the preset definition.
 *
 * @param options - host facts the definition depends on.
 * @param options.platform - `process.platform` value of the host.
 * @param options.standDownCompaction - whether billion-context owns compaction.
 * @returns a definition `agentPresets.register()` accepts.
 */
export declare function buildAgentPresetDefinition(options: {
    platform: string;
    standDownCompaction?: boolean;
}): AgentPresetDefinition;
