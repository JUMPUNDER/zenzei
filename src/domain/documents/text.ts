import { MAX_EXTRACTED_TEXT_CHARACTERS } from "./constants";
import { normalizeExtractedText } from "./sanitize";
import { DocumentValidationError } from "./validation";

export interface BoundedText {
  text: string;
  truncated: boolean;
}

export function decodeBoundedText(
  bytes: Uint8Array,
  fileName: string,
): BoundedText {
  let decoded: string;
  try {
    decoded = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch (error) {
    throw new DocumentValidationError(
      "file_signature_mismatch",
      "Text documents must use UTF-8 encoding.",
      fileName,
      { cause: error },
    );
  }

  const normalized = normalizeExtractedText(decoded);
  return {
    text: normalized.slice(0, MAX_EXTRACTED_TEXT_CHARACTERS),
    truncated: normalized.length > MAX_EXTRACTED_TEXT_CHARACTERS,
  };
}
