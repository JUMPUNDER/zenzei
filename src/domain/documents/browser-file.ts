import type { BrowserFileLike, DocumentFileLike } from "./types";

/**
 * Adapts the browser File surface without retaining or serializing the File.
 * Bytes are only requested when the processing pipeline calls readBytes.
 */
export function fromBrowserFile(file: BrowserFileLike): DocumentFileLike {
  return {
    name: file.name,
    mediaType: file.type,
    sizeBytes: file.size,
    async readBytes() {
      return new Uint8Array(await file.arrayBuffer());
    },
  };
}
