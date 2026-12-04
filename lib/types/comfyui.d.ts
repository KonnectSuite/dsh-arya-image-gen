/** ComfyUI text-to-image and image-to-image adapters using an imported API-format workflow. */
import type { ImageMediaType } from '@deepseek-ai/dsh-attachment';
import type { ComfyUIGenerationParams } from './shared.js';
export interface ComfyUIJobTimings {
    /** Jobs already queued ahead of this one when it was submitted. */
    queueAhead: number;
    /** Wall time from submission until the job started executing. */
    queueMs: number;
    /** Wall time the job spent executing before its output was history-visible. */
    execMs: number;
    /** Submission to completion, including upload and download. */
    totalMs: number;
}
export interface GeneratedComfyUIImage {
    data: Uint8Array;
    mediaType: ImageMediaType;
    /** Concrete seed injected into the workflow, surfaced for provenance metadata. */
    seed: number;
    timings: ComfyUIJobTimings;
    comfyVersion?: string;
}
/** Source image bytes a ComfyUI workflow accepts through its image input. */
export interface ComfyUISourceImage {
    data: Uint8Array;
    mediaType: ImageMediaType;
}
interface ComfyUIJobInput {
    baseURL: string;
    timeoutMs: number;
    signal: AbortSignal;
    /** Extra request headers, e.g. a reverse-proxy Authorization token. */
    headers?: Record<string, string>;
    /** ComfyUI client id; the /ws progress socket must use the same value. */
    clientId?: string;
}
/** Run one ComfyUI text-to-image workflow and return its first final image. */
export declare function generateComfyUIImage(input: ComfyUIJobInput & ComfyUIGenerationParams & {
    workflowJson: string;
    prompt: string;
    maxBytes: number;
}): Promise<GeneratedComfyUIImage>;
/** Upload the source image(s), run the workflow, and return its first final image. */
export declare function editComfyUIImage(input: ComfyUIJobInput & ComfyUIGenerationParams & {
    workflowJson: string;
    prompt: string;
    /** Single reference; kept for callers that pass one image. */
    sourceImage?: ComfyUISourceImage;
    /** Ordered references for a workflow that declares `{{images}}`. */
    sourceImages?: readonly ComfyUISourceImage[];
    maxBytes: number;
}): Promise<GeneratedComfyUIImage>;
export {};
