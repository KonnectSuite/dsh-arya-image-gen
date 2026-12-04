/** Local-ComfyUI image-generation Bundle for DeepSeek Harness. */
import type { Context } from '@deepseek-ai/cordis';
import { Config } from './config.js';
import { type ComfyUIServerStatus } from './shared.js';
export { Config } from './config.js';
export { IMAGE_ROUTE, DELETE_ROUTE, SAVE_WORKSPACE_ROUTE, imageAttachmentFromMeta } from './image-route.js';
export { IMPORT_ROUTE } from './shared.js';
export { STUDIO_ROUTE } from './shared.js';
export { INSPIRATION_ROUTE } from './shared.js';
export { COMFYUI_SERVER_ROUTE, COMFYUI_PROGRESS_ROUTE } from './shared.js';
export { CANVAS_STATE_ROUTE } from './shared.js';
export declare const name = "dsh-image-gen";
export declare const inject: string[];
export declare function apply(ctx: Context, config?: Config): void;
/** Re-exported for the server-control route's typed status payload. */
export type { ComfyUIServerStatus };
