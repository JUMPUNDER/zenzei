import { z } from "zod";

import { redactSensitiveData } from "../privacy/sanitize";

export const CURRENT_SCHEMA_VERSION = "2025-alpha.1" as const;
export const TAX_YEAR = 2025 as const;
export const MAX_W2_ENTRIES = 50;
export const MAX_INTEREST_ENTRIES = 100;
export const MAX_DOCUMENTS = 100;
export const MAX_PROPOSALS = 200;
export const MAX_AUDIT_EVENTS = 500;
export const MAX_AUDIT_CHANGES_PER_EVENT = 100;
export const MAX_FIELD_META_ENTRIES = 1_000;
export const MAX_SERIALIZED_WORKSPACE_CHARS = 1_000_000;

export const REQUIRED_REVIEW_SECTIONS = [
  "basics",
  "income",
  "scope",
] as const;
export const ReviewSectionSchema = z.enum(REQUIRED_REVIEW_SECTIONS);
export type ReviewSection = z.infer<typeof ReviewSectionSchema>;

/**
 * Money is represented as integer cents throughout the domain. Keeping this
 * schema exported gives document parsers, commands, and calculation adapters a
 * single validation boundary.
 */
export const MoneyCentsSchema = z.number().int().nonnegative().safe();
export type MoneyCents = z.infer<typeof MoneyCentsSchema>;

export const StableIdSchema = z.string().trim().min(1).max(128);
export const IsoTimestampSchema = z.iso.datetime({ offset: true });

export const FilingStatusSchema = z.enum([
  "single",
  "married_filing_jointly",
]);
export type FilingStatus = z.infer<typeof FilingStatusSchema>;

export const PersonRoleSchema = z.enum(["taxpayer", "spouse"]);
export type PersonRole = z.infer<typeof PersonRoleSchema>;

export const ReturnStatusSchema = z.enum([
  "draft",
  "ready_for_review",
  "complete",
]);
export type ReturnStatus = z.infer<typeof ReturnStatusSchema>;

export const InterestSourceKindSchema = z.enum([
  "1099-int",
  "interest-statement",
  "manual",
]);
export type InterestSourceKind = z.infer<
  typeof InterestSourceKindSchema
>;

const PersonNameSchema = z.string().trim().max(120);
const OrganizationNameSchema = z.string().trim().max(200);

export const W2IncomeSchema = z.strictObject({
  id: StableIdSchema,
  owner: PersonRoleSchema,
  employerName: OrganizationNameSchema,
  box1WagesCents: MoneyCentsSchema,
  box2FederalIncomeTaxWithheldCents: MoneyCentsSchema,
});
export type W2Income = z.infer<typeof W2IncomeSchema>;

export const InterestIncomeSchema = z.strictObject({
  id: StableIdSchema,
  owner: PersonRoleSchema,
  payerName: OrganizationNameSchema,
  sourceKind: InterestSourceKindSchema,
  box1TaxableInterestCents: MoneyCentsSchema,
  box4FederalIncomeTaxWithheldCents: MoneyCentsSchema,
});
export type InterestIncome = z.infer<typeof InterestIncomeSchema>;

/** Redact common tax identifiers before a short evidence excerpt is stored. */
export function sanitizeEvidenceExcerpt(value: string): string {
  return value
    .split(/\r\n?|\n/)
    .map((line) => redactSensitiveData(line))
    .join("\n")
    .trim()
    .slice(0, 800);
}

const EvidenceExcerptSchema = z
  .string()
  .max(800)
  .transform(sanitizeEvidenceExcerpt);

export const EvidenceRefSchema = z.strictObject({
  documentId: StableIdSchema,
  excerpt: EvidenceExcerptSchema,
  locator: z.string().trim().max(120).optional(),
});
export type EvidenceRef = z.infer<typeof EvidenceRefSchema>;

export const FieldMetaSchema = z.strictObject({
  origin: z.enum(["manual", "document", "agent", "default"]),
  status: z.enum(["suggested", "confirmed"]),
  confidence: z.number().min(0).max(1).optional(),
  lastEventId: StableIdSchema,
  evidence: z.array(EvidenceRefSchema).max(20),
});
export type FieldMeta = z.infer<typeof FieldMetaSchema>;

const FieldMetaRecordSchema = z
  .record(z.string().min(1), FieldMetaSchema)
  .refine((fieldMeta) => Object.keys(fieldMeta).length <= MAX_FIELD_META_ENTRIES, {
    message: `Field metadata cannot exceed ${MAX_FIELD_META_ENTRIES} entries.`,
  });

export const ScopeAnswersSchema = z.strictObject({
  canBeClaimedAsDependent: z.boolean().nullable(),
  taxpayerIs65OrOlderOrBlind: z.boolean().nullable(),
  spouseIs65OrOlderOrBlind: z.boolean().nullable(),
  hasUnsupportedTaxSituations: z.boolean().nullable(),
});
export type ScopeAnswers = z.infer<typeof ScopeAnswersSchema>;

function reportDuplicateIds(
  values: readonly { id: string }[],
  path: PropertyKey[],
  context: z.RefinementCtx,
): void {
  const seen = new Set<string>();
  values.forEach((value, index) => {
    if (seen.has(value.id)) {
      context.addIssue({
        code: "custom",
        message: `Duplicate stable id: ${value.id}.`,
        path: [...path, index, "id"],
      });
    }
    seen.add(value.id);
  });
}

export const TaxReturnSchema = z.strictObject({
  id: StableIdSchema,
  schemaVersion: z.literal(CURRENT_SCHEMA_VERSION),
  revision: z.number().int().nonnegative().safe(),
  taxYear: z.literal(TAX_YEAR),
  status: ReturnStatusSchema,
  household: z.strictObject({
    filingStatus: FilingStatusSchema.nullable(),
    taxpayerName: PersonNameSchema,
    spouseName: PersonNameSchema.optional(),
  }),
  income: z.strictObject({
    w2s: z.array(W2IncomeSchema).max(MAX_W2_ENTRIES),
    interest: z.array(InterestIncomeSchema).max(MAX_INTEREST_ENTRIES),
  }),
  deduction: z.strictObject({
    kind: z.literal("standard"),
  }),
  scope: ScopeAnswersSchema,
  fieldMeta: FieldMetaRecordSchema,
  review: z.strictObject({
    confirmedSections: z.array(ReviewSectionSchema).max(REQUIRED_REVIEW_SECTIONS.length),
    lastReviewedAt: IsoTimestampSchema.nullable(),
  }),
  createdAt: IsoTimestampSchema,
  updatedAt: IsoTimestampSchema,
}).superRefine((taxReturn, context) => {
  reportDuplicateIds(taxReturn.income.w2s, ["income", "w2s"], context);
  reportDuplicateIds(
    taxReturn.income.interest,
    ["income", "interest"],
    context,
  );
  if (
    new Set(taxReturn.review.confirmedSections).size !==
    taxReturn.review.confirmedSections.length
  ) {
    context.addIssue({
      code: "custom",
      message: "Confirmed review sections must be unique.",
      path: ["review", "confirmedSections"],
    });
  }

  const hasRequiredConfirmations =
    taxReturn.review.confirmedSections.length ===
      REQUIRED_REVIEW_SECTIONS.length &&
    REQUIRED_REVIEW_SECTIONS.every((section) =>
      taxReturn.review.confirmedSections.includes(section),
    );
  if (taxReturn.status !== "draft" && !hasRequiredConfirmations) {
    context.addIssue({
      code: "custom",
      message: "A non-draft return requires all review confirmations.",
      path: ["review", "confirmedSections"],
    });
  }
  if (taxReturn.review.lastReviewedAt !== null && !hasRequiredConfirmations) {
    context.addIssue({
      code: "custom",
      message: "A reviewed return requires all review confirmations.",
      path: ["review", "confirmedSections"],
    });
  }
  if (taxReturn.status === "complete" && taxReturn.review.lastReviewedAt === null) {
    context.addIssue({
      code: "custom",
      message: "A complete return must have been reviewed.",
      path: ["review", "lastReviewedAt"],
    });
  }
});
export type TaxReturn = z.infer<typeof TaxReturnSchema>;

export const DocumentKindSchema = z.enum([
  "w2",
  "1099-int",
  "interest-statement",
  "payslip",
  "unknown",
]);
export type DocumentKind = z.infer<typeof DocumentKindSchema>;

export const DocumentStatusSchema = z.enum([
  "queued",
  "processing",
  "processed",
  "needs_review",
  "unsupported",
  "error",
]);
export type DocumentStatus = z.infer<typeof DocumentStatusSchema>;

export const DocumentResolutionDispositionSchema = z.enum([
  "entered_manually",
  "not_tax_document",
  "duplicate",
  "replaced",
]);
export type DocumentResolutionDisposition = z.infer<
  typeof DocumentResolutionDispositionSchema
>;

export const DocumentResolutionSchema = z.strictObject({
  disposition: DocumentResolutionDispositionSchema,
  resolvedAt: IsoTimestampSchema,
});
export type DocumentResolution = z.infer<typeof DocumentResolutionSchema>;

/**
 * Persisted document data is deliberately metadata-only. File bytes and full
 * extracted text are never part of ReturnWorkspace.
 */
export const DocumentRecordSchema = z
  .strictObject({
    id: StableIdSchema,
    fileName: z.string().trim().min(1).max(255),
    mimeType: z.string().trim().min(1).max(160),
    sizeBytes: z.number().int().nonnegative().safe(),
    kind: DocumentKindSchema,
    status: DocumentStatusSchema,
    excerpt: EvidenceExcerptSchema.nullable(),
    uploadedAt: IsoTimestampSchema,
    taxYear: z.number().int().min(2000).max(2100).nullable().optional(),
    contentHash: z.string().regex(/^[a-f0-9]{64}$/).optional(),
    errorMessage: z.string().trim().max(300).optional(),
    resolution: DocumentResolutionSchema.optional(),
  })
  .superRefine((document, context) => {
    if (document.status === "processed" && document.taxYear !== TAX_YEAR) {
      context.addIssue({
        code: "custom",
        message: `A processed document must be confirmed for tax year ${TAX_YEAR}.`,
        path: ["taxYear"],
      });
    }
    if (
      document.resolution &&
      !["needs_review", "unsupported", "error"].includes(document.status)
    ) {
      context.addIssue({
        code: "custom",
        message: "Only a document requiring attention can be resolved.",
        path: ["resolution"],
      });
    }
  });
export type DocumentRecord = z.infer<typeof DocumentRecordSchema>;

export const AgentChangeSchema = z.strictObject({
  operation: z.enum(["add_w2", "add_interest", "set_field"]),
  targetId: StableIdSchema.optional(),
  path: z.string().trim().min(1).max(300),
  previousValue: z.json(),
  proposedValue: z.json(),
  evidence: EvidenceExcerptSchema,
});
export type AgentChange = z.infer<typeof AgentChangeSchema>;

export const AgentProposalSchema = z.strictObject({
  id: StableIdSchema,
  baseRevision: z.number().int().nonnegative().safe(),
  status: z.enum(["pending", "accepted", "rejected", "superseded"]),
  title: z.string().trim().min(1).max(160),
  explanation: z.string().trim().min(1).max(800),
  confidence: z.number().min(0).max(1),
  sourceDocumentIds: z.array(StableIdSchema).min(1).max(20),
  changes: z.array(AgentChangeSchema).min(1).max(50),
  createdAt: IsoTimestampSchema,
  resolvedAt: IsoTimestampSchema.optional(),
  resolutionReason: z
    .enum(["accepted", "rejected", "superseded_by_manual_edit"])
    .optional(),
}).superRefine((proposal, context) => {
  const expectedReason =
    proposal.status === "accepted"
      ? "accepted"
      : proposal.status === "rejected"
        ? "rejected"
        : proposal.status === "superseded"
          ? "superseded_by_manual_edit"
          : undefined;

  if (proposal.status === "pending") {
    if (
      proposal.resolvedAt !== undefined ||
      proposal.resolutionReason !== undefined
    ) {
      context.addIssue({
        code: "custom",
        message: "A pending proposal cannot have resolution metadata.",
        path: ["status"],
      });
    }
  } else {
    if (proposal.resolvedAt === undefined) {
      context.addIssue({
        code: "custom",
        message: "A resolved proposal must include resolvedAt.",
        path: ["resolvedAt"],
      });
    }
    if (proposal.resolutionReason !== expectedReason) {
      context.addIssue({
        code: "custom",
        message: `Resolution reason must be ${expectedReason}.`,
        path: ["resolutionReason"],
      });
    }
  }

  if (
    new Set(proposal.sourceDocumentIds).size !==
    proposal.sourceDocumentIds.length
  ) {
    context.addIssue({
      code: "custom",
      message: "Proposal source document IDs must be unique.",
      path: ["sourceDocumentIds"],
    });
  }
});
export type AgentProposal = z.infer<typeof AgentProposalSchema>;

export const AuditChangeSchema = z.strictObject({
  path: z.string().trim().min(1).max(300),
  previousValue: z.json(),
  nextValue: z.json(),
});
export type AuditChange = z.infer<typeof AuditChangeSchema>;

export const AuditEventSchema = z.strictObject({
  id: StableIdSchema,
  revision: z.number().int().positive().safe(),
  actor: z.enum(["manual", "agent", "system"]),
  commandType: z.string().trim().min(1).max(100),
  summary: z.string().trim().min(1).max(300),
  changes: z.array(AuditChangeSchema).max(MAX_AUDIT_CHANGES_PER_EVENT),
  proposalId: StableIdSchema.optional(),
  createdAt: IsoTimestampSchema,
});
export type AuditEvent = z.infer<typeof AuditEventSchema>;

export const ReturnWorkspaceSchema = z.strictObject({
  schemaVersion: z.literal(CURRENT_SCHEMA_VERSION),
  return: TaxReturnSchema,
  documents: z.array(DocumentRecordSchema).max(MAX_DOCUMENTS),
  proposals: z.array(AgentProposalSchema).max(MAX_PROPOSALS),
  auditEvents: z.array(AuditEventSchema).max(MAX_AUDIT_EVENTS),
}).superRefine((workspace, context) => {
  reportDuplicateIds(workspace.documents, ["documents"], context);
  reportDuplicateIds(workspace.proposals, ["proposals"], context);
  reportDuplicateIds(workspace.auditEvents, ["auditEvents"], context);
});
export type ReturnWorkspace = z.infer<typeof ReturnWorkspaceSchema>;
