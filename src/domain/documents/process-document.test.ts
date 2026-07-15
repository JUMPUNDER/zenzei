import { describe, expect, it, vi } from "vitest";

import { MAX_EXTRACTED_TEXT_CHARACTERS } from "./constants";
import { W2_TEXT } from "./fixtures/forms";
import {
  processDocument,
  processDocumentSelection,
} from "./process-document";
import type { DocumentFileLike } from "./types";

function textFile(name: string, text: string): DocumentFileLike {
  const bytes = new TextEncoder().encode(text);
  return {
    name,
    mediaType: "text/plain",
    sizeBytes: bytes.byteLength,
    readBytes: async () => bytes,
  };
}

function pdfFile(name = "w2.pdf"): DocumentFileLike {
  const bytes = new TextEncoder().encode("%PDF-1.7\nfixture");
  return {
    name,
    mediaType: "application/pdf",
    sizeBytes: bytes.byteLength,
    readBytes: async () => bytes,
  };
}

function options() {
  return {
    idFactory: () => "document_fixed",
    now: () => "2026-07-15T00:00:00.000Z",
  };
}

describe("processDocument", () => {
  it("returns DocumentRecord-ready metadata plus a persisted-safe W-2 result", async () => {
    const result = await processDocument(
      textFile("../uploads/My W-2 2025.txt", W2_TEXT),
      options(),
    );

    expect(result.metadata).toEqual({
      id: "document_fixed",
      fileName: "My-W-2-2025.txt",
      mimeType: "text/plain",
      sizeBytes: new TextEncoder().encode(W2_TEXT).byteLength,
      kind: "w2",
      status: "processed",
      taxYear: 2025,
      contentHash: expect.stringMatching(/^[a-f0-9]{64}$/),
      excerpt: expect.any(String),
      uploadedAt: "2026-07-15T00:00:00.000Z",
    });
    expect(result.extraction).toMatchObject({
      kind: "w2",
      status: "extracted",
      candidate: {
        kind: "w2",
        taxYear: { value: 2025 },
        box1WagesCents: { value: 7_500_025 },
      },
    });
    expect(result).not.toHaveProperty("bytes");
    expect(result.extraction).not.toHaveProperty("text");
    expect(JSON.stringify(result)).not.toContain(W2_TEXT.trim());
  });

  it("uses a stable SHA-256 fingerprint of validated file bytes", async () => {
    const first = await processDocument(
      textFile("first-w2.txt", W2_TEXT),
      options(),
    );
    const second = await processDocument(
      textFile("renamed-w2.txt", W2_TEXT),
      options(),
    );
    const changed = await processDocument(
      textFile("changed-w2.txt", `${W2_TEXT}\nChanged`),
      options(),
    );

    expect(first.metadata.contentHash).toMatch(/^[a-f0-9]{64}$/);
    expect(second.metadata.contentHash).toBe(first.metadata.contentHash);
    expect(changed.metadata.contentHash).not.toBe(first.metadata.contentHash);
  });

  it("returns a clear needs-review fallback for images without retaining bytes", async () => {
    const bytes = new Uint8Array([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
    ]);
    const result = await processDocument(
      {
        name: "w2-scan.png",
        mediaType: "image/png",
        sizeBytes: bytes.byteLength,
        readBytes: async () => bytes,
      },
      options(),
    );

    expect(result.metadata).toMatchObject({
      kind: "w2",
      status: "needs_review",
      excerpt: null,
    });
    expect(result.extraction.candidate).toBeNull();
    expect(result.extraction.warnings).toContainEqual(
      expect.objectContaining({ code: "image_requires_ocr" }),
    );
    expect(JSON.stringify(result)).not.toContain("137,80,78,71");
  });

  it("keeps PDFs metadata-only and never accesses the removed parser seam", async () => {
    const legacyParserAccess = vi.fn(() => {
      throw new Error("PDF parser access is forbidden in the alpha");
    });
    const guardedOptions = Object.defineProperty(options(), "pdfModuleLoader", {
      configurable: true,
      get: legacyParserAccess,
    });

    const result = await processDocument(pdfFile(), guardedOptions);

    expect(legacyParserAccess).not.toHaveBeenCalled();
    expect(result.metadata).toMatchObject({
      kind: "w2",
      status: "needs_review",
      taxYear: null,
      excerpt: null,
    });
    expect(result.extraction).toMatchObject({
      kind: "w2",
      status: "needs_review",
      candidate: null,
      evidence: [],
      textTruncated: false,
    });
    expect(result.extraction).not.toHaveProperty("pageCount");
    expect(result.extraction.warnings).toContainEqual(
      expect.objectContaining({ code: "pdf_requires_manual_entry" }),
    );
  });

  it("fails closed when a recognized text document contains conflicting tax years", async () => {
    const result = await processDocument(
      textFile("w2-conflict.txt", `${W2_TEXT}\nTax year 2024`),
      options(),
    );

    expect(result.metadata).toMatchObject({
      kind: "w2",
      status: "needs_review",
      taxYear: null,
      excerpt: null,
    });
    expect(result.extraction.candidate).toBeNull();
    expect(result.extraction.warnings).toContainEqual(
      expect.objectContaining({ code: "conflicting_tax_year" }),
    );
  });

  it("never marks a non-2025 text document as processed", async () => {
    const result = await processDocument(
      textFile("w2-2024.txt", W2_TEXT.replace("2025", "2024")),
      options(),
    );

    expect(result.metadata).toMatchObject({
      status: "needs_review",
      taxYear: 2024,
    });
    expect(result.extraction.status).toBe("needs_review");
  });

  it("bounds text before parsing and reports truncation", async () => {
    const longText = `${W2_TEXT}\n${"A".repeat(
      MAX_EXTRACTED_TEXT_CHARACTERS + 500,
    )}`;
    const result = await processDocument(
      textFile("w2-long.txt", longText),
      options(),
    );

    expect(result.extraction.textTruncated).toBe(true);
    expect(result.extraction.warnings).toContainEqual(
      expect.objectContaining({ code: "text_truncated" }),
    );
    expect(result.extraction).not.toHaveProperty("text");
  });

  it("processes a valid selection in order", async () => {
    const result = await processDocumentSelection(
      [textFile("first.txt", W2_TEXT), textFile("second.txt", W2_TEXT)],
      {
        idFactory: (() => {
          let id = 0;
          return () => `document_${++id}`;
        })(),
        now: () => "2026-07-15T00:00:00.000Z",
      },
    );

    expect(result.documents.map((document) => document.metadata.id)).toEqual([
      "document_1",
      "document_2",
    ]);
  });
});
