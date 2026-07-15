export const MAX_FILES_PER_SELECTION = 5;
export const MAX_FILE_SIZE_BYTES = 8 * 1024 * 1024;
export const MAX_EXTRACTED_TEXT_CHARACTERS = 60_000;
export const MAX_EVIDENCE_CHARACTERS = 240;
export const MAX_STORED_EVIDENCE_SNIPPETS = 12;
export const MAX_SANITIZED_FILENAME_CHARACTERS = 180;
export const SUPPORTED_DOCUMENT_TAX_YEAR = 2025 as const;

export const PDF_MEDIA_TYPE = "application/pdf";

export const TEXT_MEDIA_TYPES = new Set([
  "text/plain",
  "text/csv",
]);

export const IMAGE_MEDIA_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "image/tiff",
  "image/heic",
  "image/heif",
]);

export const EXECUTABLE_EXTENSIONS = new Set([
  "app",
  "bat",
  "bin",
  "cmd",
  "com",
  "cpl",
  "dll",
  "dmg",
  "exe",
  "html",
  "htm",
  "jar",
  "js",
  "mjs",
  "msi",
  "ps1",
  "scr",
  "sh",
  "svg",
  "vbs",
  "wasm",
  "xml",
]);
