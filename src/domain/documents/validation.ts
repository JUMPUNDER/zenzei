import {
  EXECUTABLE_EXTENSIONS,
  IMAGE_MEDIA_TYPES,
  MAX_FILES_PER_SELECTION,
  MAX_FILE_SIZE_BYTES,
  PDF_MEDIA_TYPE,
  TEXT_MEDIA_TYPES,
} from "./constants";
import { sanitizeFilename } from "./sanitize";
import type {
  DocumentFileLike,
  SupportedMediaFamily,
} from "./types";

export type DocumentValidationErrorCode =
  | "too_many_files"
  | "empty_file"
  | "file_too_large"
  | "invalid_file_metadata"
  | "executable_file"
  | "unsupported_file_type"
  | "media_type_mismatch"
  | "file_signature_mismatch"
  | "file_size_mismatch"
  | "file_read_failed";

export class DocumentValidationError extends Error {
  readonly code: DocumentValidationErrorCode;
  readonly fileName?: string;

  constructor(
    code: DocumentValidationErrorCode,
    message: string,
    fileName?: string,
    options?: ErrorOptions,
  ) {
    super(message, options);
    this.name = "DocumentValidationError";
    this.code = code;
    this.fileName = fileName;
  }
}

export interface ValidatedDocumentMetadata {
  fileName: string;
  declaredMediaType: string;
  mediaFamily: SupportedMediaFamily;
  extension: string;
}

export interface SniffedDocument extends ValidatedDocumentMetadata {
  mimeType: string;
}

const IMAGE_EXTENSIONS = new Map<string, string>([
  ["jpg", "image/jpeg"],
  ["jpeg", "image/jpeg"],
  ["png", "image/png"],
  ["webp", "image/webp"],
  ["gif", "image/gif"],
  ["tif", "image/tiff"],
  ["tiff", "image/tiff"],
  ["heic", "image/heic"],
  ["heif", "image/heif"],
]);

const TEXT_EXTENSIONS = new Map<string, string>([
  ["txt", "text/plain"],
  ["csv", "text/csv"],
]);

function extensionOf(fileName: string): string {
  const finalName = fileName.split(/[\\/]/).pop() ?? fileName;
  const dot = finalName.lastIndexOf(".");
  return dot > 0 ? finalName.slice(dot + 1).toLowerCase() : "";
}

function extensionFamily(extension: string): SupportedMediaFamily | null {
  if (extension === "pdf") {
    return "pdf";
  }
  if (IMAGE_EXTENSIONS.has(extension)) {
    return "image";
  }
  if (TEXT_EXTENSIONS.has(extension)) {
    return "text";
  }
  return null;
}

function mediaFamily(mediaType: string): SupportedMediaFamily | null {
  if (mediaType === PDF_MEDIA_TYPE) {
    return "pdf";
  }
  if (IMAGE_MEDIA_TYPES.has(mediaType)) {
    return "image";
  }
  if (TEXT_MEDIA_TYPES.has(mediaType)) {
    return "text";
  }
  return null;
}

function normalizeMediaType(mediaType: string): string {
  return mediaType.split(";", 1)[0].trim().toLowerCase();
}

function assertSafeName(originalName: string, safeName: string): void {
  const extensions = originalName
    .split(/[\\/]/)
    .pop()
    ?.toLowerCase()
    .split(".")
    .slice(1) ?? [];

  if (extensions.some((extension) => EXECUTABLE_EXTENSIONS.has(extension))) {
    throw new DocumentValidationError(
      "executable_file",
      "Executable or active-content files are not accepted.",
      safeName,
    );
  }
}

export function validateDocumentSelection(
  files: readonly DocumentFileLike[],
): ValidatedDocumentMetadata[] {
  if (files.length > MAX_FILES_PER_SELECTION) {
    throw new DocumentValidationError(
      "too_many_files",
      `Select no more than ${MAX_FILES_PER_SELECTION} files at once.`,
    );
  }

  return files.map(validateDocumentMetadata);
}

export function validateDocumentMetadata(
  file: DocumentFileLike,
): ValidatedDocumentMetadata {
  const fileName = sanitizeFilename(file.name);
  if (!file.name.trim() || !Number.isSafeInteger(file.sizeBytes)) {
    throw new DocumentValidationError(
      "invalid_file_metadata",
      "The file name and size are invalid.",
      fileName,
    );
  }
  if (file.sizeBytes <= 0) {
    throw new DocumentValidationError(
      "empty_file",
      "The selected file is empty.",
      fileName,
    );
  }
  if (file.sizeBytes > MAX_FILE_SIZE_BYTES) {
    throw new DocumentValidationError(
      "file_too_large",
      `Files must be ${MAX_FILE_SIZE_BYTES} bytes or smaller.`,
      fileName,
    );
  }

  assertSafeName(file.name, fileName);

  const extension = extensionOf(fileName);
  const declaredMediaType = normalizeMediaType(file.mediaType);
  const byExtension = extensionFamily(extension);
  const byMediaType = mediaFamily(declaredMediaType);
  const genericMediaType =
    declaredMediaType === "" || declaredMediaType === "application/octet-stream";

  if (!genericMediaType && byMediaType === null) {
    throw new DocumentValidationError(
      "unsupported_file_type",
      "Use a PDF, common image, plain text, or CSV file.",
      fileName,
    );
  }
  if (byExtension === null && byMediaType === null) {
    throw new DocumentValidationError(
      "unsupported_file_type",
      "The file extension and media type are not supported.",
      fileName,
    );
  }
  if (byExtension && byMediaType && byExtension !== byMediaType) {
    throw new DocumentValidationError(
      "media_type_mismatch",
      "The file extension does not match its declared media type.",
      fileName,
    );
  }

  return {
    fileName,
    declaredMediaType,
    mediaFamily: byMediaType ?? byExtension!,
    extension,
  };
}

function startsWith(bytes: Uint8Array, signature: readonly number[]): boolean {
  return signature.every((byte, index) => bytes[index] === byte);
}

function asciiAt(bytes: Uint8Array, start: number, length: number): string {
  return String.fromCharCode(...bytes.subarray(start, start + length));
}

function sniffImageMediaType(bytes: Uint8Array): string | null {
  if (startsWith(bytes, [0xff, 0xd8, 0xff])) {
    return "image/jpeg";
  }
  if (startsWith(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) {
    return "image/png";
  }
  if (asciiAt(bytes, 0, 4) === "RIFF" && asciiAt(bytes, 8, 4) === "WEBP") {
    return "image/webp";
  }
  const gif = asciiAt(bytes, 0, 6);
  if (gif === "GIF87a" || gif === "GIF89a") {
    return "image/gif";
  }
  if (
    startsWith(bytes, [0x49, 0x49, 0x2a, 0x00]) ||
    startsWith(bytes, [0x4d, 0x4d, 0x00, 0x2a])
  ) {
    return "image/tiff";
  }
  if (asciiAt(bytes, 4, 4) === "ftyp") {
    const brand = asciiAt(bytes, 8, 4).toLowerCase();
    if (["heic", "heix", "hevc", "hevx"].includes(brand)) {
      return "image/heic";
    }
    if (["heif", "heim", "heis", "mif1", "msf1"].includes(brand)) {
      return "image/heif";
    }
  }
  return null;
}

function looksLikePdf(bytes: Uint8Array): boolean {
  const prefix = asciiAt(bytes, 0, Math.min(bytes.length, 16));
  return /^\s*%PDF-/.test(prefix);
}

function looksLikeText(bytes: Uint8Array): boolean {
  const sample = bytes.subarray(0, Math.min(bytes.length, 4096));
  if (sample.includes(0)) {
    return false;
  }
  let controls = 0;
  for (const byte of sample) {
    if (byte < 0x20 && byte !== 0x09 && byte !== 0x0a && byte !== 0x0d) {
      controls += 1;
    }
  }
  return controls / sample.length < 0.05;
}

function looksExecutable(bytes: Uint8Array): boolean {
  return (
    startsWith(bytes, [0x4d, 0x5a]) ||
    startsWith(bytes, [0x7f, 0x45, 0x4c, 0x46]) ||
    startsWith(bytes, [0xca, 0xfe, 0xba, 0xbe]) ||
    startsWith(bytes, [0xfe, 0xed, 0xfa, 0xce]) ||
    startsWith(bytes, [0xfe, 0xed, 0xfa, 0xcf]) ||
    startsWith(bytes, [0xcf, 0xfa, 0xed, 0xfe]) ||
    startsWith(bytes, [0x23, 0x21])
  );
}

export function validateDocumentBytes(
  file: DocumentFileLike,
  metadata: ValidatedDocumentMetadata,
  bytes: Uint8Array,
): SniffedDocument {
  if (bytes.byteLength !== file.sizeBytes) {
    throw new DocumentValidationError(
      "file_size_mismatch",
      "The bytes read do not match the declared file size.",
      metadata.fileName,
    );
  }

  if (looksExecutable(bytes)) {
    throw new DocumentValidationError(
      "executable_file",
      "Executable content is not accepted.",
      metadata.fileName,
    );
  }

  const imageType = sniffImageMediaType(bytes);
  const actualFamily: SupportedMediaFamily | null = looksLikePdf(bytes)
    ? "pdf"
    : imageType
      ? "image"
      : looksLikeText(bytes)
        ? "text"
        : null;
  if (actualFamily === null || actualFamily !== metadata.mediaFamily) {
    throw new DocumentValidationError(
      "file_signature_mismatch",
      "The file content does not match its declared type.",
      metadata.fileName,
    );
  }

  if (actualFamily === "image") {
    const expectedFromExtension = IMAGE_EXTENSIONS.get(metadata.extension);
    const expectedFromMedia = IMAGE_MEDIA_TYPES.has(metadata.declaredMediaType)
      ? metadata.declaredMediaType
      : undefined;
    if (
      (expectedFromExtension && expectedFromExtension !== imageType) ||
      (expectedFromMedia && expectedFromMedia !== imageType)
    ) {
      throw new DocumentValidationError(
        "file_signature_mismatch",
        "The image signature does not match its extension or media type.",
        metadata.fileName,
      );
    }
  }

  const mimeType =
    actualFamily === "pdf"
      ? PDF_MEDIA_TYPE
      : actualFamily === "image"
        ? imageType!
        : metadata.declaredMediaType === "text/csv" || metadata.extension === "csv"
          ? "text/csv"
          : "text/plain";

  return { ...metadata, mimeType };
}

export async function readAndValidateDocument(
  file: DocumentFileLike,
  metadata = validateDocumentMetadata(file),
): Promise<{ metadata: SniffedDocument; bytes: Uint8Array }> {
  let bytes: Uint8Array;
  try {
    bytes = await file.readBytes();
  } catch (error) {
    throw new DocumentValidationError(
      "file_read_failed",
      "The selected file could not be read.",
      metadata.fileName,
      { cause: error },
    );
  }
  return {
    metadata: validateDocumentBytes(file, metadata, bytes),
    bytes,
  };
}
