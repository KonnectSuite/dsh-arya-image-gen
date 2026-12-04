//#region lib/types/agent-preset/toolset.js
/** Unknown names `restrict()` reports, so the retry can drop exactly those. */
function unknownNamesFrom(error) {
	return [...(error instanceof Error ? error.message : String(error)).matchAll(/"([^"]+)"/gu)].map((match) => match[1] ?? "").filter((name) => name.length > 0);
}
/**
* Apply the allow mask.
*
* @param ctx - the row's context, which must resolve to the agent scope.
* @param config - the row configuration from the preset definition.
*/
function apply(ctx, config = {}) {
	const requested = Array.isArray(config.allow) ? [...new Set(config.allow.filter((name) => typeof name === "string" && name.length > 0))] : [];
	if (requested.length === 0) {
		ctx.logger?.info?.("arya-image-toolset: no allow list configured; leaving the tool set untouched");
		return;
	}
	let allow = requested;
	for (let attempt = 0; attempt < 3; attempt++) try {
		ctx.effect(() => ctx.tools.restrict({ allow }));
		const dropped = requested.filter((name) => !allow.includes(name));
		if (dropped.length > 0) ctx.logger?.info?.(`arya-image-toolset: not registered on this host, skipped: ${dropped.join(", ")}`);
		return;
	} catch (error) {
		const unknown = unknownNamesFrom(error).filter((name) => allow.includes(name));
		const kept = allow.filter((name) => !unknown.includes(name));
		if (unknown.length === 0 || kept.length === 0 || kept.length === allow.length) {
			ctx.logger?.warn?.(`arya-image-toolset: tool mask not applied: ${describe(error)}`);
			return;
		}
		allow = kept;
	}
	ctx.logger?.warn?.("arya-image-toolset: tool mask not applied: the registry kept refusing names");
}
const inject = ["tools"];
apply.inject = inject;
/**
* Describe a thrown value for a log line.
*
* @param error - whatever was thrown.
* @returns a short message.
*/
function describe(error) {
	if (error !== null && typeof error === "object" && "message" in error) {
		const message = error.message;
		if (typeof message === "string") return message;
	}
	return String(error);
}
//#endregion
export { apply, inject };
