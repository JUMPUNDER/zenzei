import { describe, expect, it, vi } from "vitest";

import { fromBrowserFile } from "./browser-file";
import {
  MAX_FILES_PER_SELECTION,
  MAX_FILE_SIZE_BYTES,
} from "./constants";
import { sanitizeFilename } from "./sanitize";
import type { DocumentFileLike } from "./types";
import {
  DocumentValidationError,
  readAndValidateDocument,
  validateDocumentMetadata,
  validateDocumentSelection,
} from "./validation";

function fileLike(
  name: string,
  mediaType: string,
  bytes: Uint8Array,
  sizeBytes = bytes.byteLength,
): DocumentFileLike {
  return {
    name,
    mediaType,
    sizeBytes,
    readBytes: async () => bytes,
  };
}

describe("document validation", () => {
  it("limits each selection to five files before reading bytes", () => {
    const files = Array.from({ length: MAX_FILES_PER_SELECTION + 1 }, (_, index) =>
      fileLike(`form-${index}.txt`, "text/plain", new TextEncoder().encode("tax")),
    );

    expect(() => validateDocumentSelection(files)).toThrowError(
      expect.objectContaining({ code: "too_many_files" }),
    );
  });

  it("rejects empty and oversized files", () => {
    expect(() =>
      validateDocumentMetadata(fileLike("empty.txt", "text/plain", new Uint8Array())),
    ).toThrowError(expect.objectContaining({ code: "empty_file" }));
    expect(() =>
      validateDocumentMetadata(
        fileLike(
          "large.pdf",
          "application/pdf",
          new Uint8Array([1]),
          MAX_FILE_SIZE_BYTES + 1,
        ),
      ),
    ).toThrowError(expect.objectContaining({ code: "file_too_large" }));
  });

  it("rejects executable names and mismatched declared types", () => {
    expect(() =>
      validateDocumentMetadata(
        fileLike("statement.exe.pdf", "application/pdf", new Uint8Array([1])),
      ),
    ).toThrowError(expect.objectContaining({ code: "executable_file" }));
    expect(() =>
      validateDocumentMetadata(
        fileLike("statement.pdf", "text/plain", new Uint8Array([1])),
      ),
    ).toThrowError(expect.objectContaining({ code: "media_type_mismatch" }));
    expect(() =>
      validateDocumentMetadata(
        fileLike("statement.html", "text/plain", new Uint8Array([1])),
      ),
    ).toThrowError(expect.objectContaining({ code: "executable_file" }));
  });

  it("sanitizes path, control, and active filename characters", () => {
    expect(sanitizeFilename("../taxes/ W-2 <Ada>\u0000 2025.pdf")).toBe(
      "W-2-Ada-2025.pdf",
    );
  });

  it("redacts common tax identifiers from persisted filenames", () => {
    expect(sanitizeFilename("W2-123-45-6789.pdf")).toBe(
      "W2-redacted-tax-id.pdf",
    );
    expect(sanitizeFilename("1099-12-3456789.txt")).toBe(
      "1099-redacted-tax-id.txt",
    );
    expect(sanitizeFilename("Statement-account-12345678.pdf")).toBe(
      "Statement-redacted-account-number.pdf",
    );
    expect(sanitizeFilename("W2-DOB-01-02-1990.pdf")).toBe(
      "W2-redacted-date-of-birth.pdf",
    );
    expect(sanitizeFilename("W2-DOB-1990-01-02.pdf")).toBe(
      "W2-redacted-date-of-birth.pdf",
    );
    expect(sanitizeFilename("W2-123\u202e-45-6789.pdf")).toBe(
      "W2-redacted-tax-id.pdf",
    );
  });

  it("sniffs valid PDF, image, and UTF-8 text content", async () => {
    const pdf = fileLike(
      "w2.pdf",
      "application/pdf",
      new TextEncoder().encode("%PDF-1.7\n"),
    );
    const png = fileLike(
      "scan.png",
      "image/png",
      new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    );
    const text = fileLike(
      "interest.txt",
      "application/octet-stream",
      new TextEncoder().encode("Interest statement"),
    );

    await expect(readAndValidateDocument(pdf)).resolves.toMatchObject({
      metadata: { mediaFamily: "pdf", mimeType: "application/pdf" },
    });
    await expect(readAndValidateDocument(png)).resolves.toMatchObject({
      metadata: { mediaFamily: "image", mimeType: "image/png" },
    });
    await expect(readAndValidateDocument(text)).resolves.toMatchObject({
      metadata: { mediaFamily: "text", mimeType: "text/plain" },
    });
  });

  it("rejects content and image signatures that disagree with metadata", async () => {
    const fakePdf = fileLike(
      "w2.pdf",
      "application/pdf",
      new TextEncoder().encode("not a pdf"),
    );
    const pngAsJpeg = fileLike(
      "scan.jpg",
      "image/jpeg",
      new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    );

    await expect(readAndValidateDocument(fakePdf)).rejects.toMatchObject({
      code: "file_signature_mismatch",
    });
    await expect(readAndValidateDocument(pngAsJpeg)).rejects.toMatchObject({
      code: "file_signature_mismatch",
    });

    const disguisedExecutable = fileLike(
      "notes.txt",
      "text/plain",
      new Uint8Array([0x4d, 0x5a, 0x74, 0x65, 0x78, 0x74]),
    );
    await expect(readAndValidateDocument(disguisedExecutable)).rejects.toMatchObject({
      code: "executable_file",
    });
  });

  it("detects provider size and read failures", async () => {
    const mismatch = fileLike(
      "form.txt",
      "text/plain",
      new TextEncoder().encode("short"),
      100,
    );
    await expect(readAndValidateDocument(mismatch)).rejects.toMatchObject({
      code: "file_size_mismatch",
    });

    const readFailure: DocumentFileLike = {
      name: "form.txt",
      mediaType: "text/plain",
      sizeBytes: 10,
      readBytes: async () => {
        throw new Error("reader failed");
      },
    };
    await expect(readAndValidateDocument(readFailure)).rejects.toBeInstanceOf(
      DocumentValidationError,
    );
  });
});

describe("browser File adapter", () => {
  it("does not read a File until the provider-neutral input is consumed", async () => {
    const bytes = new TextEncoder().encode("Form W-2");
    const arrayBuffer = vi.fn(async () => bytes.buffer);
    const adapted = fromBrowserFile({
      name: "w2.txt",
      type: "text/plain",
      size: bytes.byteLength,
      arrayBuffer,
    });

    expect(arrayBuffer).not.toHaveBeenCalled();
    await expect(adapted.readBytes()).resolves.toEqual(bytes);
    expect(arrayBuffer).toHaveBeenCalledTimes(1);
  });
});
