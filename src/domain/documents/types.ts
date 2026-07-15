export type DocumentKind =
  | "w2"
  | "1099-int"
  | "interest-statement"
  | "payslip"
  | "unknown";

export type SupportedMediaFamily = "pdf" | "image" | "text";

/** Provider-neutral input. Implementations may read bytes once and discard them. */
export interface DocumentFileLike {
  name: string;
  mediaType: string;
  sizeBytes: number;
  readBytes(): Promise<Uint8Array>;
}

/** The small structural surface used by the browser File adapter. */
export interface BrowserFileLike {
  readonly name: string;
  readonly type: string;
  readonly size: number;
  arrayBuffer(): Promise<ArrayBuffer>;
}

export interface EvidenceSnippet {
  text: string;
  page?: number;
}

export interface ExtractedValue<T> {
  value: T;
  confidence: number;
  evidence: EvidenceSnippet;
}

export type ExtractionWarningCode =
  | "text_truncated"
  | "pdf_requires_manual_entry"
  | "image_requires_ocr"
  | "unknown_document"
  | "missing_employer_name"
  | "missing_employee_name"
  | "missing_payer_name"
  | "missing_recipient_name"
  | "missing_tax_year"
  | "conflicting_tax_year"
  | "wrong_tax_year"
  | "missing_box_1"
  | "missing_box_2"
  | "missing_box_4"
  | "negative_money_value"
  | "malformed_money_value"
  | "payslip_estimate_only"
  | "missing_ytd_wages"
  | "missing_ytd_withholding";

export interface ExtractionWarning {
  code: ExtractionWarningCode;
  severity: "info" | "warning";
  message: string;
}

export interface W2Candidate {
  kind: "w2";
  isEstimate: false;
  maySuggestCanonicalEntry: true;
  confidence: number;
  taxYear?: ExtractedValue<number>;
  employerName?: ExtractedValue<string>;
  employeeName?: ExtractedValue<string>;
  box1WagesCents?: ExtractedValue<number>;
  box2FederalIncomeTaxWithheldCents?: ExtractedValue<number>;
}

export interface InterestCandidate {
  kind: "1099-int" | "interest-statement";
  isEstimate: false;
  maySuggestCanonicalEntry: true;
  confidence: number;
  taxYear?: ExtractedValue<number>;
  payerName?: ExtractedValue<string>;
  recipientName?: ExtractedValue<string>;
  box1TaxableInterestCents?: ExtractedValue<number>;
  box4FederalIncomeTaxWithheldCents?: ExtractedValue<number>;
}

export interface PayslipCandidate {
  kind: "payslip";
  isEstimate: true;
  maySuggestCanonicalEntry: false;
  confidence: number;
  employerName?: ExtractedValue<string>;
  employeeName?: ExtractedValue<string>;
  yearToDateGrossPayCents?: ExtractedValue<number>;
  yearToDateFederalIncomeTaxWithheldCents?: ExtractedValue<number>;
  payPeriodEnd?: ExtractedValue<string>;
}

export type DocumentCandidate =
  | W2Candidate
  | InterestCandidate
  | PayslipCandidate;

export interface CandidateParserResult<T extends DocumentCandidate> {
  candidate: T;
  status: "extracted" | "needs_review";
  warnings: ExtractionWarning[];
}

export interface DocumentExtractionResult {
  kind: DocumentKind;
  status: "extracted" | "needs_review";
  confidence: number;
  candidate: DocumentCandidate | null;
  warnings: ExtractionWarning[];
  evidence: EvidenceSnippet[];
  textTruncated: boolean;
}

/** Structurally compatible with the persisted DocumentRecord after processing. */
export interface DocumentRecordReadyMetadata {
  id: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  kind: DocumentKind;
  status: "processed" | "needs_review";
  taxYear: number | null;
  contentHash: string;
  excerpt: string | null;
  uploadedAt: string;
}

export interface ProcessedDocument {
  metadata: DocumentRecordReadyMetadata;
  extraction: DocumentExtractionResult;
}

export interface DocumentClassification {
  kind: DocumentKind;
  confidence: number;
  signals: string[];
}

export interface ProcessDocumentOptions {
  idFactory?: () => string;
  now?: () => Date | string;
}

export interface ProcessSelectionResult {
  documents: ProcessedDocument[];
}
