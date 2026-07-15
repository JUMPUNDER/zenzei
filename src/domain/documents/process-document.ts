import {
  MAX_STORED_EVIDENCE_SNIPPETS,
  SUPPORTED_DOCUMENT_TAX_YEAR,
} from "./constants";
import { classifyDocument } from "./classify";
import { parseDocumentCandidate } from "./parsers";
import { decodeBoundedText } from "./text";
import type {
  DocumentCandidate,
  DocumentExtractionResult,
  DocumentFileLike,
  EvidenceSnippet,
  ExtractionWarning,
  ProcessDocumentOptions,
  ProcessedDocument,
  ProcessSelectionResult,
} from "./types";
import {
  readAndValidateDocument,
  validateDocumentMetadata,
  validateDocumentSelection,
  type ValidatedDocumentMetadata,
} from "./validation";

function createDocumentId(options: ProcessDocumentOptions): string {
  const supplied = options.idFactory?.();
  if (supplied !== undefined) {
    if (!/^[A-Za-z0-9][A-Za-z0-9_-]{0,127}$/.test(supplied)) {
      throw new TypeError("The document id factory returned an invalid stable id.");
    }
    return supplied;
  }
  const uuid = globalThis.crypto?.randomUUID?.();
  if (uuid) {
    return `document_${uuid}`;
  }
  return `document_${Date.now().toString(36)}_${Math.random().toString(36).slice(2)}`;
}

function timestamp(options: ProcessDocumentOptions): string {
  const supplied = options.now?.() ?? new Date();
  const date = supplied instanceof Date ? supplied : new Date(supplied);
  if (Number.isNaN(date.getTime())) {
    throw new TypeError("The document clock returned an invalid timestamp.");
  }
  return date.toISOString();
}

function isEvidenceContainer(
  value: unknown,
): value is { evidence: EvidenceSnippet } {
  if (typeof value !== "object" || value === null || !("evidence" in value)) {
    return false;
  }
  const evidence = value.evidence;
  return (
    typeof evidence === "object" &&
    evidence !== null &&
    "text" in evidence &&
    typeof evidence.text === "string"
  );
}

function candidateEvidence(candidate: DocumentCandidate | null): EvidenceSnippet[] {
  if (!candidate) {
    return [];
  }
  const seen = new Set<string>();
  const evidence: EvidenceSnippet[] = [];
  for (const value of Object.values(candidate)) {
    if (!isEvidenceContainer(value) || !value.evidence.text) {
      continue;
    }
    const key = `${value.evidence.page ?? ""}:${value.evidence.text}`;
    if (!seen.has(key)) {
      seen.add(key);
      evidence.push(value.evidence);
    }
  }
  return evidence.slice(0, MAX_STORED_EVIDENCE_SNIPPETS);
}

function uniqueWarnings(warnings: ExtractionWarning[]): ExtractionWarning[] {
  const seen = new Set<string>();
  return warnings.filter((warning) => {
    const key = `${warning.code}:${warning.message}`;
    if (seen.has(key)) {
      return false;
    }
    seen.add(key);
    return true;
  });
}

async function sha256Hex(bytes: Uint8Array): Promise<string> {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) {
    throw new TypeError("SHA-256 document fingerprinting is unavailable.");
  }

  // Copy into an owned ArrayBuffer so the digest input is valid even when the
  // original bytes are a view over a shared or larger backing buffer.
  const input = new Uint8Array(bytes.byteLength);
  input.set(bytes);
  const digest = new Uint8Array(
    await subtle.digest("SHA-256", input.buffer),
  );
  return Array.from(digest, (byte) => byte.toString(16).padStart(2, "0")).join(
    "",
  );
}

function candidateTaxYear(candidate: DocumentCandidate | null): number | null {
  if (candidate === null || candidate.kind === "payslip") {
    return null;
  }
  return candidate.taxYear?.value ?? null;
}

async function processValidatedDocument(
  file: DocumentFileLike,
  validated: ValidatedDocumentMetadata,
  options: ProcessDocumentOptions,
): Promise<ProcessedDocument> {
  const { metadata: sniffed, bytes } = await readAndValidateDocument(
    file,
    validated,
  );
  const contentHash = await sha256Hex(bytes);
  let text = "";
  let textTruncated = false;
  const warnings: ExtractionWarning[] = [];

  if (sniffed.mediaFamily === "text") {
    const decoded = decodeBoundedText(bytes, sniffed.fileName);
    text = decoded.text;
    textTruncated = decoded.truncated;
  }

  if (textTruncated) {
    warnings.push({
      code: "text_truncated",
      severity: "warning",
      message: "Only the bounded beginning of this document was analyzed.",
    });
  }

  const classification = classifyDocument(text, sniffed.fileName);
  let candidate: DocumentCandidate | null = null;
  let status: DocumentExtractionResult["status"] = "needs_review";

  if (sniffed.mediaFamily === "image") {
    warnings.push({
      code: "image_requires_ocr",
      severity: "warning",
      message: "Image text extraction is not available locally; enter values manually or use a TXT or CSV export.",
    });
  } else if (sniffed.mediaFamily === "pdf") {
    warnings.push({
      code: "pdf_requires_manual_entry",
      severity: "warning",
      message: "PDF contents are not read in this alpha. Keep this source attached and enter its values manually, or use a TXT or CSV export.",
    });
  } else {
    const parsed = parseDocumentCandidate(classification.kind, text);
    if (parsed) {
      warnings.push(...parsed.warnings);
      const hasConflictingTaxYears = parsed.warnings.some(
        (warning) => warning.code === "conflicting_tax_year",
      );
      if (!hasConflictingTaxYears) {
        candidate = parsed.candidate;
        status = parsed.status;
      }
    } else {
      warnings.push({
        code: "unknown_document",
        severity: "warning",
        message: "This document was not recognized as a W-2, interest statement, or payslip.",
      });
    }
  }

  const taxYear = candidateTaxYear(candidate);
  if (status === "extracted" && taxYear !== SUPPORTED_DOCUMENT_TAX_YEAR) {
    status = "needs_review";
  }

  const evidence = candidateEvidence(candidate);
  const extraction: DocumentExtractionResult = {
    kind: classification.kind,
    status,
    confidence: candidate
      ? Math.min(classification.confidence, candidate.confidence)
      : classification.confidence,
    candidate,
    warnings: uniqueWarnings(warnings),
    evidence,
    textTruncated,
  };

  return {
    metadata: {
      id: createDocumentId(options),
      fileName: sniffed.fileName,
      mimeType: sniffed.mimeType,
      sizeBytes: file.sizeBytes,
      kind: extraction.kind,
      status: status === "extracted" ? "processed" : "needs_review",
      taxYear,
      contentHash,
      excerpt: evidence[0]?.text ?? null,
      uploadedAt: timestamp(options),
    },
    extraction,
  };
}

export async function processDocument(
  file: DocumentFileLike,
  options: ProcessDocumentOptions = {},
): Promise<ProcessedDocument> {
  return processValidatedDocument(file, validateDocumentMetadata(file), options);
}

export async function processDocumentSelection(
  files: readonly DocumentFileLike[],
  options: ProcessDocumentOptions = {},
): Promise<ProcessSelectionResult> {
  const validated = validateDocumentSelection(files);
  const documents: ProcessedDocument[] = [];
  for (let index = 0; index < files.length; index += 1) {
    documents.push(
      await processValidatedDocument(files[index], validated[index], options),
    );
  }
  return { documents };
}
