import { z } from "zod";

import {
  AgentProposalSchema,
  DocumentKindSchema,
  DocumentRecordSchema,
  DocumentResolutionDispositionSchema,
  DocumentStatusSchema,
  EvidenceRefSchema,
  FilingStatusSchema,
  InterestIncomeSchema,
  InterestSourceKindSchema,
  MoneyCentsSchema,
  PersonRoleSchema,
  REQUIRED_REVIEW_SECTIONS,
  ReviewSectionSchema,
  ReturnStatusSchema,
  ReturnWorkspaceSchema,
  ScopeAnswersSchema,
  StableIdSchema,
  TAX_YEAR,
  W2IncomeSchema,
  type AgentChange,
  type AgentProposal,
  type AuditChange,
  type DocumentRecord,
  type FieldMeta,
  type ReturnWorkspace,
  type ReviewSection,
} from "./model";
import {
  createDomainId,
  getDomainTimestamp,
  type DomainFactoryDependencies,
} from "./factory";
import { selectReturnBlockers, type ReturnBlocker } from "./selectors";

const ExpectedRevisionSchema = z.number().int().nonnegative().safe();
const ActorSchema = z.enum(["manual", "agent", "system"]);
const OriginSchema = z.enum(["manual", "document", "agent", "default"]);

const CommandContextShape = {
  expectedRevision: ExpectedRevisionSchema,
  actor: ActorSchema.optional(),
  origin: OriginSchema.optional(),
  proposalId: StableIdSchema.optional(),
  confidence: z.number().min(0).max(1).optional(),
  evidence: z.array(EvidenceRefSchema).max(20).optional(),
};

const W2FieldsSchema = z.strictObject({
  id: StableIdSchema.optional(),
  owner: PersonRoleSchema,
  employerName: z.string().trim().max(200),
  box1WagesCents: MoneyCentsSchema,
  box2FederalIncomeTaxWithheldCents: MoneyCentsSchema,
});

const W2ChangesSchema = z
  .strictObject({
    owner: PersonRoleSchema.optional(),
    employerName: z.string().trim().max(200).optional(),
    box1WagesCents: MoneyCentsSchema.optional(),
    box2FederalIncomeTaxWithheldCents: MoneyCentsSchema.optional(),
  })
  .refine((changes) => Object.keys(changes).length > 0, {
    message: "At least one W-2 field must be updated.",
  });

const InterestFieldsSchema = z.strictObject({
  id: StableIdSchema.optional(),
  owner: PersonRoleSchema,
  payerName: z.string().trim().max(200),
  sourceKind: InterestSourceKindSchema,
  box1TaxableInterestCents: MoneyCentsSchema,
  box4FederalIncomeTaxWithheldCents: MoneyCentsSchema,
});

const InterestChangesSchema = z
  .strictObject({
    owner: PersonRoleSchema.optional(),
    payerName: z.string().trim().max(200).optional(),
    sourceKind: InterestSourceKindSchema.optional(),
    box1TaxableInterestCents: MoneyCentsSchema.optional(),
    box4FederalIncomeTaxWithheldCents: MoneyCentsSchema.optional(),
  })
  .refine((changes) => Object.keys(changes).length > 0, {
    message: "At least one interest field must be updated.",
  });

const DocumentFieldsSchema = z.strictObject({
  id: StableIdSchema.optional(),
  fileName: z.string().trim().min(1).max(255),
  mimeType: z.string().trim().min(1).max(160),
  sizeBytes: z.number().int().nonnegative().safe(),
  kind: DocumentKindSchema,
  status: DocumentStatusSchema,
  excerpt: z.string().max(800).nullable(),
  uploadedAt: z.iso.datetime({ offset: true }).optional(),
  taxYear: z.number().int().min(2000).max(2100).nullable().optional(),
  contentHash: z.string().regex(/^[a-f0-9]{64}$/).optional(),
  errorMessage: z.string().trim().max(300).optional(),
});

const DocumentChangesSchema = z
  .strictObject({
    kind: DocumentKindSchema.optional(),
    status: DocumentStatusSchema.optional(),
    excerpt: z.string().max(800).nullable().optional(),
    taxYear: z.number().int().min(2000).max(2100).nullable().optional(),
    errorMessage: z.string().trim().max(300).nullable().optional(),
  })
  .refine((changes) => Object.keys(changes).length > 0, {
    message: "At least one document field must be updated.",
  });

const AgentW2ValueSchema = z.strictObject({
  owner: PersonRoleSchema,
  employerName: z.string().trim().min(1).max(200),
  box1WagesCents: MoneyCentsSchema,
  box2FederalIncomeTaxWithheldCents: MoneyCentsSchema,
});

const AgentInterestValueSchema = z.strictObject({
  owner: PersonRoleSchema,
  payerName: z.string().trim().min(1).max(200),
  sourceKind: z.enum(["1099-int", "interest-statement"]),
  box1TaxableInterestCents: MoneyCentsSchema,
  box4FederalIncomeTaxWithheldCents: MoneyCentsSchema,
});

export const SetFilingStatusCommandSchema = z.strictObject({
  ...CommandContextShape,
  type: z.literal("set_filing_status"),
  filingStatus: FilingStatusSchema,
});

export const SetBasicInformationCommandSchema = z.strictObject({
  ...CommandContextShape,
  type: z.literal("set_basic_information"),
  taxpayerName: z.string().trim().max(120),
  spouseName: z.string().trim().max(120).optional(),
});

export const SetScopeAnswersCommandSchema = z.strictObject({
  ...CommandContextShape,
  type: z.literal("set_scope_answers"),
  answers: ScopeAnswersSchema,
});

export const AddW2CommandSchema = z.strictObject({
  ...CommandContextShape,
  type: z.literal("add_w2"),
  w2: W2FieldsSchema,
});

export const UpdateW2CommandSchema = z.strictObject({
  ...CommandContextShape,
  type: z.literal("update_w2"),
  id: StableIdSchema,
  changes: W2ChangesSchema,
});

export const RemoveW2CommandSchema = z.strictObject({
  ...CommandContextShape,
  type: z.literal("remove_w2"),
  id: StableIdSchema,
});

export const AddInterestCommandSchema = z.strictObject({
  ...CommandContextShape,
  type: z.literal("add_interest"),
  interest: InterestFieldsSchema,
});

export const UpdateInterestCommandSchema = z.strictObject({
  ...CommandContextShape,
  type: z.literal("update_interest"),
  id: StableIdSchema,
  changes: InterestChangesSchema,
});

export const RemoveInterestCommandSchema = z.strictObject({
  ...CommandContextShape,
  type: z.literal("remove_interest"),
  id: StableIdSchema,
});

export const AddDocumentCommandSchema = z.strictObject({
  ...CommandContextShape,
  type: z.literal("add_document"),
  document: DocumentFieldsSchema,
});

export const UpdateDocumentCommandSchema = z.strictObject({
  ...CommandContextShape,
  type: z.literal("update_document"),
  id: StableIdSchema,
  changes: DocumentChangesSchema,
});

export const ResolveDocumentCommandSchema = z.strictObject({
  ...CommandContextShape,
  type: z.literal("resolve_document"),
  id: StableIdSchema,
  disposition: DocumentResolutionDispositionSchema,
});

export const AddProposalCommandSchema = z.strictObject({
  ...CommandContextShape,
  type: z.literal("add_proposal"),
  proposal: AgentProposalSchema,
});

export const AcceptProposalCommandSchema = z.strictObject({
  ...CommandContextShape,
  type: z.literal("accept_proposal"),
  id: StableIdSchema,
});

export const RejectProposalCommandSchema = z.strictObject({
  ...CommandContextShape,
  type: z.literal("reject_proposal"),
  id: StableIdSchema,
});

export const SetReviewSectionCommandSchema = z.strictObject({
  ...CommandContextShape,
  type: z.literal("set_review_section"),
  section: ReviewSectionSchema,
  confirmed: z.boolean(),
});

export const MarkReviewedCommandSchema = z.strictObject({
  ...CommandContextShape,
  type: z.literal("mark_reviewed"),
});

export const SetReturnStatusCommandSchema = z.strictObject({
  ...CommandContextShape,
  type: z.literal("set_status"),
  status: ReturnStatusSchema,
});

export const ReturnCommandSchema = z.discriminatedUnion("type", [
  SetFilingStatusCommandSchema,
  SetBasicInformationCommandSchema,
  SetScopeAnswersCommandSchema,
  AddW2CommandSchema,
  UpdateW2CommandSchema,
  RemoveW2CommandSchema,
  AddInterestCommandSchema,
  UpdateInterestCommandSchema,
  RemoveInterestCommandSchema,
  AddDocumentCommandSchema,
  UpdateDocumentCommandSchema,
  ResolveDocumentCommandSchema,
  AddProposalCommandSchema,
  AcceptProposalCommandSchema,
  RejectProposalCommandSchema,
  SetReviewSectionCommandSchema,
  MarkReviewedCommandSchema,
  SetReturnStatusCommandSchema,
]);

export type ReturnCommand = z.infer<typeof ReturnCommandSchema>;
export type CommandActor = z.infer<typeof ActorSchema>;
export type CommandOrigin = z.infer<typeof OriginSchema>;

export class StaleRevisionError extends Error {
  readonly expectedRevision: number;
  readonly actualRevision: number;

  constructor(expectedRevision: number, actualRevision: number) {
    super(
      `Return revision conflict: expected ${expectedRevision}, received ${actualRevision}.`,
    );
    this.name = "StaleRevisionError";
    this.expectedRevision = expectedRevision;
    this.actualRevision = actualRevision;
  }
}

export class ReturnEntityNotFoundError extends Error {
  readonly entityType: "w2" | "interest" | "document" | "proposal";
  readonly entityId: string;

  constructor(
    entityType: "w2" | "interest" | "document" | "proposal",
    entityId: string,
  ) {
    super(`No ${entityType} entry exists with id "${entityId}".`);
    this.name = "ReturnEntityNotFoundError";
    this.entityType = entityType;
    this.entityId = entityId;
  }
}

export class ReturnCommandConflictError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ReturnCommandConflictError";
  }
}

export class StaleProposalError extends ReturnCommandConflictError {
  readonly proposalId: string;

  constructor(proposalId: string, message: string) {
    super(message);
    this.name = "StaleProposalError";
    this.proposalId = proposalId;
  }
}

export class UnsafeAgentChangeError extends ReturnCommandConflictError {
  readonly path: string;

  constructor(
    path: string,
    message = "The proposal targets an unsupported field path.",
  ) {
    super(message);
    this.name = "UnsafeAgentChangeError";
    this.path = path;
  }
}

export class ReturnNotReadyError extends Error {
  readonly blockers: ReturnBlocker[];

  constructor(blockers: ReturnBlocker[]) {
    super("The return has unresolved items and is not ready for review.");
    this.name = "ReturnNotReadyError";
    this.blockers = blockers;
  }
}

function pointerSegment(value: string): string {
  return value.replace(/~/g, "~0").replace(/\//g, "~1");
}

function asJsonValue(value: unknown): z.infer<ReturnType<typeof z.json>> {
  return z.json().parse(value === undefined ? null : value);
}

function valuesEqual(left: unknown, right: unknown): boolean {
  return JSON.stringify(left) === JSON.stringify(right);
}

function pushChange(
  changes: AuditChange[],
  path: string,
  previousValue: unknown,
  nextValue: unknown,
): void {
  if (valuesEqual(previousValue, nextValue)) {
    return;
  }

  changes.push({
    path,
    previousValue: asJsonValue(previousValue),
    nextValue: asJsonValue(nextValue),
  });
}

function normalizePath(path: string): string[] {
  if (path.startsWith("/")) {
    return path
      .split("/")
      .slice(1)
      .filter(Boolean)
      .map((segment) => segment.replace(/~1/g, "/").replace(/~0/g, "~"));
  }

  return path
    .replace(/\[(?:"|')?([^\]"']+)(?:"|')?\]/g, ".$1")
    .split(/[.]/)
    .map((segment) => segment.trim())
    .filter(Boolean)
    .map((segment) => segment.replace(/~1/g, "/").replace(/~0/g, "~"));
}

export function fieldPathsOverlap(left: string, right: string): boolean {
  const leftSegments = normalizePath(left);
  const rightSegments = normalizePath(right);
  const sharedLength = Math.min(leftSegments.length, rightSegments.length);

  if (sharedLength === 0) {
    return false;
  }

  for (let index = 0; index < sharedLength; index += 1) {
    if (leftSegments[index] !== rightSegments[index]) {
      return false;
    }
  }

  return true;
}

function summaryForCommand(command: ReturnCommand): string {
  switch (command.type) {
    case "set_filing_status":
      return "Updated filing status";
    case "set_basic_information":
      return "Updated basic information";
    case "set_scope_answers":
      return "Updated scope answers";
    case "add_w2":
      return "Added a W-2";
    case "update_w2":
      return "Updated a W-2";
    case "remove_w2":
      return "Removed a W-2";
    case "add_interest":
      return "Added taxable interest";
    case "update_interest":
      return "Updated taxable interest";
    case "remove_interest":
      return "Removed taxable interest";
    case "add_document":
      return "Added a source document";
    case "update_document":
      return "Updated a source document";
    case "resolve_document":
      return "Resolved a source document";
    case "add_proposal":
      return "Agent proposed return changes";
    case "accept_proposal":
      return "Accepted agent-proposed values";
    case "reject_proposal":
      return "Rejected an agent proposal";
    case "set_review_section":
      return command.confirmed
        ? `Confirmed ${command.section}`
        : `Reopened ${command.section}`;
    case "mark_reviewed":
      return "Marked the return reviewed";
    case "set_status":
      return `Changed return status to ${command.status}`;
  }
}

function originForCommand(command: ReturnCommand): CommandOrigin {
  if (command.origin) {
    return command.origin;
  }

  if (command.actor === "agent") {
    return "agent";
  }

  return command.actor === "system" ? "default" : "manual";
}

function createFieldMeta(
  command: ReturnCommand,
  eventId: string,
): FieldMeta {
  const origin = originForCommand(command);
  return {
    origin,
    status: "confirmed",
    ...(command.confidence === undefined
      ? {}
      : { confidence: command.confidence }),
    lastEventId: eventId,
    evidence: command.evidence ?? [],
  };
}

function supersedeManualOverlaps(
  proposals: ReturnWorkspace["proposals"],
  paths: string[],
  timestamp: string,
  auditChanges: AuditChange[],
): ReturnWorkspace["proposals"] {
  return proposals.map((proposal) => {
    if (
      proposal.status !== "pending" ||
      !proposal.changes.some((change) =>
        paths.some((path) =>
          change.operation === "set_field"
            ? fieldPathsOverlap(change.path, path)
            : change.path === path,
        ),
      )
    ) {
      return proposal;
    }

    pushChange(
      auditChanges,
      `/proposals/${pointerSegment(proposal.id)}/status`,
      proposal.status,
      "superseded",
    );
    pushChange(
      auditChanges,
      `/proposals/${pointerSegment(proposal.id)}/resolvedAt`,
      proposal.resolvedAt,
      timestamp,
    );
    pushChange(
      auditChanges,
      `/proposals/${pointerSegment(proposal.id)}/resolutionReason`,
      proposal.resolutionReason,
      "superseded_by_manual_edit",
    );

    return AgentProposalSchema.parse({
      ...proposal,
      status: "superseded",
      resolvedAt: timestamp,
      resolutionReason: "superseded_by_manual_edit",
    });
  });
}

function invalidateReview(
  taxReturn: ReturnWorkspace["return"],
  section: ReviewSection,
  auditChanges: AuditChange[],
): ReturnWorkspace["return"] {
  const confirmedSections = taxReturn.review.confirmedSections.filter(
    (candidate) => candidate !== section,
  );
  let next = taxReturn;

  if (!valuesEqual(confirmedSections, taxReturn.review.confirmedSections)) {
    pushChange(
      auditChanges,
      "/review/confirmedSections",
      taxReturn.review.confirmedSections,
      confirmedSections,
    );
    next = {
      ...next,
      review: { ...next.review, confirmedSections },
    };
  }

  if (next.review.lastReviewedAt !== null) {
    pushChange(
      auditChanges,
      "/review/lastReviewedAt",
      next.review.lastReviewedAt,
      null,
    );
    next = { ...next, review: { ...next.review, lastReviewedAt: null } };
  }

  if (next.status !== "draft") {
    pushChange(auditChanges, "/status", next.status, "draft");
    next = { ...next, status: "draft" };
  }

  return next;
}

const allowedDocumentTransitions: Readonly<
  Record<DocumentRecord["status"], readonly DocumentRecord["status"][]>
> = {
  queued: ["processing", "unsupported", "error"],
  processing: ["processed", "needs_review", "unsupported", "error"],
  processed: ["processing", "needs_review"],
  needs_review: ["processing", "processed", "error"],
  unsupported: ["processing"],
  error: ["processing"],
};

function assertDocumentRecordState(document: DocumentRecord): void {
  if (document.status === "processed" && document.taxYear !== TAX_YEAR) {
    throw new ReturnCommandConflictError(
      `A processed document must be confirmed for tax year ${TAX_YEAR}.`,
    );
  }
  if (document.status === "error" && !document.errorMessage?.trim()) {
    throw new ReturnCommandConflictError(
      "An error document must include an error message.",
    );
  }
}

function assertDocumentTransition(
  previous: DocumentRecord["status"],
  next: DocumentRecord["status"],
): void {
  if (
    previous !== next &&
    !allowedDocumentTransitions[previous].includes(next)
  ) {
    throw new ReturnCommandConflictError(
      `A document cannot transition from ${previous} to ${next}.`,
    );
  }
}

function decodePointerSegment(segment: string, path: string): string {
  if (/~(?:[^01]|$)/.test(segment)) {
    throw new UnsafeAgentChangeError(
      path,
      "The proposal contains an invalid JSON Pointer escape.",
    );
  }

  return segment.replace(/~1/g, "/").replace(/~0/g, "~");
}

type AllowedSetField =
  | {
      collection: "w2s";
      id: string;
      field:
        | "owner"
        | "employerName"
        | "box1WagesCents"
        | "box2FederalIncomeTaxWithheldCents";
    }
  | {
      collection: "interest";
      id: string;
      field:
        | "owner"
        | "payerName"
        | "sourceKind"
        | "box1TaxableInterestCents"
        | "box4FederalIncomeTaxWithheldCents";
    };

type AllowedW2Field = Extract<
  AllowedSetField,
  { collection: "w2s" }
>["field"];
type AllowedInterestField = Extract<
  AllowedSetField,
  { collection: "interest" }
>["field"];

const allowedW2Fields: ReadonlySet<AllowedW2Field> = new Set([
  "owner",
  "employerName",
  "box1WagesCents",
  "box2FederalIncomeTaxWithheldCents",
]);
const allowedInterestFields: ReadonlySet<AllowedInterestField> = new Set([
  "owner",
  "payerName",
  "sourceKind",
  "box1TaxableInterestCents",
  "box4FederalIncomeTaxWithheldCents",
]);

function isAllowedW2Field(value: string): value is AllowedW2Field {
  return allowedW2Fields.has(value as AllowedW2Field);
}

function isAllowedInterestField(value: string): value is AllowedInterestField {
  return allowedInterestFields.has(value as AllowedInterestField);
}

function parseAllowedSetField(change: AgentChange): AllowedSetField {
  const pathSegments = change.path.split("/");
  if (
    change.operation !== "set_field" ||
    pathSegments.length !== 5 ||
    pathSegments[0] !== "" ||
    pathSegments[1] !== "income"
  ) {
    throw new UnsafeAgentChangeError(change.path);
  }

  const collection = pathSegments[2];
  const id = decodePointerSegment(pathSegments[3], change.path);
  const field = decodePointerSegment(pathSegments[4], change.path);
  if (!id || change.targetId !== id) {
    throw new UnsafeAgentChangeError(
      change.path,
      "A set-field proposal must identify the exact target entry.",
    );
  }

  if (collection === "w2s" && isAllowedW2Field(field)) {
    return {
      collection,
      id,
      field,
    };
  }

  if (collection === "interest" && isAllowedInterestField(field)) {
    return {
      collection,
      id,
      field,
    };
  }

  throw new UnsafeAgentChangeError(change.path);
}

function parseAgentFieldValue(
  target: AllowedSetField,
  value: unknown,
): unknown {
  if (target.field === "owner") {
    return PersonRoleSchema.parse(value);
  }
  if (target.field === "employerName" || target.field === "payerName") {
    return z.string().trim().min(1).max(200).parse(value);
  }
  if (target.field === "sourceKind") {
    return z.enum(["1099-int", "interest-statement"]).parse(value);
  }
  return MoneyCentsSchema.parse(value);
}

function currentAgentFieldValue(
  taxReturn: ReturnWorkspace["return"],
  target: AllowedSetField,
): unknown {
  if (target.collection === "w2s") {
    const entry = taxReturn.income.w2s.find(
      (candidate) => candidate.id === target.id,
    );
    if (!entry) {
      throw new ReturnEntityNotFoundError("w2", target.id);
    }
    return entry[target.field];
  }

  const entry = taxReturn.income.interest.find(
    (candidate) => candidate.id === target.id,
  );
  if (!entry) {
    throw new ReturnEntityNotFoundError("interest", target.id);
  }
  return entry[target.field];
}

function assertAgentChangeShape(change: AgentChange): void {
  if (!change.evidence.trim()) {
    throw new UnsafeAgentChangeError(
      change.path,
      "Every proposed change must include exact source evidence.",
    );
  }

  if (change.operation === "add_w2") {
    if (
      change.path !== "/income/w2s" ||
      change.targetId !== undefined ||
      change.previousValue !== null
    ) {
      throw new UnsafeAgentChangeError(change.path);
    }
    AgentW2ValueSchema.parse(change.proposedValue);
    return;
  }

  if (change.operation === "add_interest") {
    if (
      change.path !== "/income/interest" ||
      change.targetId !== undefined ||
      change.previousValue !== null
    ) {
      throw new UnsafeAgentChangeError(change.path);
    }
    AgentInterestValueSchema.parse(change.proposedValue);
    return;
  }

  const target = parseAllowedSetField(change);
  const proposedValue = parseAgentFieldValue(target, change.proposedValue);
  if (valuesEqual(proposedValue, change.previousValue)) {
    throw new UnsafeAgentChangeError(
      change.path,
      "A proposal must change the current value.",
    );
  }
}

function assertProposalStructure(
  workspace: ReturnWorkspace,
  proposal: AgentProposal,
): void {
  if (proposal.status !== "pending") {
    throw new ReturnCommandConflictError(
      "Only pending proposals can enter the proposal queue.",
    );
  }

  for (const sourceDocumentId of proposal.sourceDocumentIds) {
    if (!workspace.documents.some(({ id }) => id === sourceDocumentId)) {
      throw new ReturnEntityNotFoundError("document", sourceDocumentId);
    }
  }

  for (let index = 0; index < proposal.changes.length; index += 1) {
    const change = proposal.changes[index];
    assertAgentChangeShape(change);
    if (
      proposal.changes
        .slice(0, index)
        .some((prior) => fieldPathsOverlap(prior.path, change.path))
    ) {
      throw new UnsafeAgentChangeError(
        change.path,
        "A proposal cannot contain overlapping return changes.",
      );
    }
  }
}

function assertProposalStillApplies(
  workspace: ReturnWorkspace,
  proposal: AgentProposal,
): void {
  if (proposal.baseRevision > workspace.return.revision) {
    throw new StaleProposalError(
      proposal.id,
      "The proposal was created against a future return revision.",
    );
  }

  const canonicalChangesAfterBase = workspace.auditEvents
    .filter((event) => event.revision > proposal.baseRevision)
    .flatMap((event) => event.changes)
    .filter(
      (change) =>
        change.path.startsWith("/income/") ||
        change.path.startsWith("/household/") ||
        change.path.startsWith("/scope/") ||
        change.path.startsWith("/deduction/"),
    );

  for (const change of proposal.changes) {
    if (
      change.operation === "set_field" &&
      canonicalChangesAfterBase.some((auditChange) =>
        fieldPathsOverlap(auditChange.path, change.path),
      )
    ) {
      throw new StaleProposalError(
        proposal.id,
        `The return changed after this proposal was created at ${change.path}.`,
      );
    }

    if (change.operation === "set_field") {
      const target = parseAllowedSetField(change);
      const currentValue = currentAgentFieldValue(workspace.return, target);
      if (!valuesEqual(currentValue, change.previousValue)) {
        throw new StaleProposalError(
          proposal.id,
          `The previous value no longer matches at ${change.path}.`,
        );
      }
    }
  }
}

function proposalEvidence(
  proposal: AgentProposal,
  change: AgentChange,
): FieldMeta["evidence"] {
  return proposal.sourceDocumentIds.map((documentId) =>
    EvidenceRefSchema.parse({
      documentId,
      excerpt: change.evidence,
      locator: change.path.slice(0, 120),
    }),
  );
}

function acceptedProposalFieldMeta(
  proposal: AgentProposal,
  change: AgentChange,
  eventId: string,
): FieldMeta {
  return {
    origin: "agent",
    status: "confirmed",
    confidence: proposal.confidence,
    lastEventId: eventId,
    evidence: proposalEvidence(proposal, change),
  };
}

function assertAgentOwnerIsSupported(
  taxReturn: ReturnWorkspace["return"],
  owner: "taxpayer" | "spouse",
): void {
  if (
    owner === "spouse" &&
    taxReturn.household.filingStatus !== "married_filing_jointly"
  ) {
    throw new ReturnCommandConflictError(
      "Spouse-owned agent values require Married Filing Jointly.",
    );
  }
}

function assertRequiredReviewSections(
  taxReturn: ReturnWorkspace["return"],
): void {
  const confirmed = new Set(taxReturn.review.confirmedSections);
  const missing = REQUIRED_REVIEW_SECTIONS.filter(
    (section) => !confirmed.has(section),
  );
  if (missing.length > 0) {
    throw new ReturnCommandConflictError(
      `Confirm the ${missing.join(", ")} review ${missing.length === 1 ? "section" : "sections"} first.`,
    );
  }
}

function assertWorkspaceReadyForReview(
  workspace: ReturnWorkspace,
  taxReturn: ReturnWorkspace["return"],
  documents: ReturnWorkspace["documents"],
  proposals: ReturnWorkspace["proposals"],
): void {
  const candidate = { ...workspace, return: taxReturn, documents, proposals };
  const blockers = selectReturnBlockers(candidate);
  if (blockers.length > 0) {
    throw new ReturnNotReadyError(blockers);
  }
  if (proposals.some((proposal) => proposal.status === "pending")) {
    throw new ReturnCommandConflictError(
      "Accept or reject every pending agent suggestion first.",
    );
  }
  assertRequiredReviewSections(taxReturn);
}

export function applyReturnCommand(
  workspaceInput: ReturnWorkspace,
  commandInput: ReturnCommand,
  dependencies: DomainFactoryDependencies = {},
): ReturnWorkspace {
  const workspace = ReturnWorkspaceSchema.parse(workspaceInput);
  const command = ReturnCommandSchema.parse(commandInput);
  const currentRevision = workspace.return.revision;

  if (command.type === "add_proposal") {
    const existing = workspace.proposals.find(
      ({ id }) => id === command.proposal.id,
    );
    if (existing) {
      if (valuesEqual(existing, command.proposal)) {
        return workspaceInput;
      }
      throw new ReturnCommandConflictError(
        `A proposal with id "${command.proposal.id}" already exists.`,
      );
    }
  }

  if (command.type === "accept_proposal" || command.type === "reject_proposal") {
    const proposal = workspace.proposals.find(({ id }) => id === command.id);
    if (!proposal) {
      throw new ReturnEntityNotFoundError("proposal", command.id);
    }
    const requestedStatus =
      command.type === "accept_proposal" ? "accepted" : "rejected";
    if (proposal.status === requestedStatus) {
      return workspaceInput;
    }
    if (proposal.status !== "pending") {
      throw new ReturnCommandConflictError(
        `A ${proposal.status} proposal cannot be ${requestedStatus}.`,
      );
    }
  }

  if (command.expectedRevision !== currentRevision) {
    throw new StaleRevisionError(command.expectedRevision, currentRevision);
  }

  if (currentRevision === Number.MAX_SAFE_INTEGER) {
    throw new ReturnCommandConflictError(
      "The return revision cannot be incremented safely.",
    );
  }

  const timestamp = getDomainTimestamp(dependencies);
  const eventId = createDomainId("event", dependencies);
  const auditChanges: AuditChange[] = [];
  const changedFieldPaths: string[] = [];
  const removedFieldPrefixes: string[] = [];
  const proposalFieldMeta: Record<string, FieldMeta> = {};
  let invalidatedSection: ReviewSection | null = null;
  let taxReturn = workspace.return;
  let documents = workspace.documents;
  let proposals = workspace.proposals;

  switch (command.type) {
    case "set_filing_status": {
      if (
        command.filingStatus === "single" &&
        (taxReturn.income.w2s.some((entry) => entry.owner === "spouse") ||
          taxReturn.income.interest.some(
            (entry) => entry.owner === "spouse",
          ))
      ) {
        throw new ReturnCommandConflictError(
          "Remove spouse-owned income before changing the filing status to Single.",
        );
      }

      const path = "/household/filingStatus";
      pushChange(
        auditChanges,
        path,
        taxReturn.household.filingStatus,
        command.filingStatus,
      );
      taxReturn = {
        ...taxReturn,
        household: {
          ...taxReturn.household,
          filingStatus: command.filingStatus,
        },
      };
      changedFieldPaths.push(path);
      invalidatedSection = "basics";
      break;
    }

    case "set_basic_information": {
      const taxpayerPath = "/household/taxpayerName";
      const spousePath = "/household/spouseName";
      pushChange(
        auditChanges,
        taxpayerPath,
        taxReturn.household.taxpayerName,
        command.taxpayerName,
      );
      pushChange(
        auditChanges,
        spousePath,
        taxReturn.household.spouseName,
        command.spouseName,
      );

      const household = {
        filingStatus: taxReturn.household.filingStatus,
        taxpayerName: command.taxpayerName,
        ...(command.spouseName === undefined
          ? {}
          : { spouseName: command.spouseName }),
      };
      taxReturn = { ...taxReturn, household };
      changedFieldPaths.push(taxpayerPath, spousePath);
      invalidatedSection = "basics";
      break;
    }

    case "set_scope_answers": {
      for (const key of Object.keys(command.answers) as Array<
        keyof typeof command.answers
      >) {
        const path = `/scope/${key}`;
        pushChange(
          auditChanges,
          path,
          taxReturn.scope[key],
          command.answers[key],
        );
        changedFieldPaths.push(path);
      }
      taxReturn = { ...taxReturn, scope: { ...command.answers } };
      invalidatedSection = "scope";
      break;
    }

    case "add_w2": {
      const id = command.w2.id ?? createDomainId("w2", dependencies);
      if (taxReturn.income.w2s.some((entry) => entry.id === id)) {
        throw new ReturnCommandConflictError(
          `A W-2 entry with id "${id}" already exists.`,
        );
      }
      const w2 = W2IncomeSchema.parse({ ...command.w2, id });
      const prefix = `/income/w2s/${pointerSegment(id)}`;
      pushChange(auditChanges, prefix, null, w2);
      taxReturn = {
        ...taxReturn,
        income: {
          ...taxReturn.income,
          w2s: [...taxReturn.income.w2s, w2],
        },
      };
      changedFieldPaths.push(
        `${prefix}/owner`,
        `${prefix}/employerName`,
        `${prefix}/box1WagesCents`,
        `${prefix}/box2FederalIncomeTaxWithheldCents`,
      );
      invalidatedSection = "income";
      break;
    }

    case "update_w2": {
      const index = taxReturn.income.w2s.findIndex(
        (entry) => entry.id === command.id,
      );
      if (index < 0) {
        throw new ReturnEntityNotFoundError("w2", command.id);
      }
      const previous = taxReturn.income.w2s[index];
      const updated = W2IncomeSchema.parse({ ...previous, ...command.changes });
      const prefix = `/income/w2s/${pointerSegment(command.id)}`;

      for (const key of Object.keys(command.changes) as Array<
        keyof typeof command.changes
      >) {
        const path = `${prefix}/${key}`;
        pushChange(auditChanges, path, previous[key], updated[key]);
        changedFieldPaths.push(path);
      }

      const w2s = [...taxReturn.income.w2s];
      w2s[index] = updated;
      taxReturn = {
        ...taxReturn,
        income: { ...taxReturn.income, w2s },
      };
      invalidatedSection = "income";
      break;
    }

    case "remove_w2": {
      const index = taxReturn.income.w2s.findIndex(
        (entry) => entry.id === command.id,
      );
      if (index < 0) {
        throw new ReturnEntityNotFoundError("w2", command.id);
      }
      const prefix = `/income/w2s/${pointerSegment(command.id)}`;
      pushChange(auditChanges, prefix, taxReturn.income.w2s[index], null);
      taxReturn = {
        ...taxReturn,
        income: {
          ...taxReturn.income,
          w2s: taxReturn.income.w2s.filter(
            (entry) => entry.id !== command.id,
          ),
        },
      };
      changedFieldPaths.push(prefix);
      removedFieldPrefixes.push(prefix);
      invalidatedSection = "income";
      break;
    }

    case "add_interest": {
      const id =
        command.interest.id ?? createDomainId("interest", dependencies);
      if (taxReturn.income.interest.some((entry) => entry.id === id)) {
        throw new ReturnCommandConflictError(
          `An interest entry with id "${id}" already exists.`,
        );
      }
      const interest = InterestIncomeSchema.parse({ ...command.interest, id });
      const prefix = `/income/interest/${pointerSegment(id)}`;
      pushChange(auditChanges, prefix, null, interest);
      taxReturn = {
        ...taxReturn,
        income: {
          ...taxReturn.income,
          interest: [...taxReturn.income.interest, interest],
        },
      };
      changedFieldPaths.push(
        `${prefix}/owner`,
        `${prefix}/payerName`,
        `${prefix}/sourceKind`,
        `${prefix}/box1TaxableInterestCents`,
        `${prefix}/box4FederalIncomeTaxWithheldCents`,
      );
      invalidatedSection = "income";
      break;
    }

    case "update_interest": {
      const index = taxReturn.income.interest.findIndex(
        (entry) => entry.id === command.id,
      );
      if (index < 0) {
        throw new ReturnEntityNotFoundError("interest", command.id);
      }
      const previous = taxReturn.income.interest[index];
      const updated = InterestIncomeSchema.parse({
        ...previous,
        ...command.changes,
      });
      const prefix = `/income/interest/${pointerSegment(command.id)}`;

      for (const key of Object.keys(command.changes) as Array<
        keyof typeof command.changes
      >) {
        const path = `${prefix}/${key}`;
        pushChange(auditChanges, path, previous[key], updated[key]);
        changedFieldPaths.push(path);
      }

      const interest = [...taxReturn.income.interest];
      interest[index] = updated;
      taxReturn = {
        ...taxReturn,
        income: { ...taxReturn.income, interest },
      };
      invalidatedSection = "income";
      break;
    }

    case "remove_interest": {
      const index = taxReturn.income.interest.findIndex(
        (entry) => entry.id === command.id,
      );
      if (index < 0) {
        throw new ReturnEntityNotFoundError("interest", command.id);
      }
      const prefix = `/income/interest/${pointerSegment(command.id)}`;
      pushChange(
        auditChanges,
        prefix,
        taxReturn.income.interest[index],
        null,
      );
      taxReturn = {
        ...taxReturn,
        income: {
          ...taxReturn.income,
          interest: taxReturn.income.interest.filter(
            (entry) => entry.id !== command.id,
          ),
        },
      };
      changedFieldPaths.push(prefix);
      removedFieldPrefixes.push(prefix);
      invalidatedSection = "income";
      break;
    }

    case "add_document": {
      const id =
        command.document.id ?? createDomainId("document", dependencies);
      if (documents.some((document) => document.id === id)) {
        throw new ReturnCommandConflictError(
          `A document with id "${id}" already exists.`,
        );
      }
      if (
        command.document.contentHash &&
        documents.some(
          (document) =>
            document.contentHash === command.document.contentHash,
        )
      ) {
        throw new ReturnCommandConflictError(
          "This document has already been added to the return.",
        );
      }
      const document = DocumentRecordSchema.parse({
        ...command.document,
        id,
        uploadedAt: command.document.uploadedAt ?? timestamp,
      });
      assertDocumentRecordState(document);
      const path = `/documents/${pointerSegment(id)}`;
      pushChange(auditChanges, path, null, document);
      documents = [...documents, document];
      invalidatedSection = "income";
      break;
    }

    case "update_document": {
      const index = documents.findIndex(({ id }) => id === command.id);
      if (index < 0) {
        throw new ReturnEntityNotFoundError("document", command.id);
      }
      const previous = documents[index];
      const nextStatus = command.changes.status ?? previous.status;
      assertDocumentTransition(previous.status, nextStatus);

      const shouldClearPriorError =
        command.changes.status !== undefined && nextStatus !== "error";
      const nextErrorMessage =
        command.changes.errorMessage === null || shouldClearPriorError
          ? undefined
          : command.changes.errorMessage ?? previous.errorMessage;
      const nextResolution =
        nextStatus === previous.status ? previous.resolution : undefined;
      const updated = DocumentRecordSchema.parse({
        id: previous.id,
        fileName: previous.fileName,
        mimeType: previous.mimeType,
        sizeBytes: previous.sizeBytes,
        kind: command.changes.kind ?? previous.kind,
        status: nextStatus,
        excerpt:
          command.changes.excerpt === undefined
            ? previous.excerpt
            : command.changes.excerpt,
        uploadedAt: previous.uploadedAt,
        ...(command.changes.taxYear === undefined && previous.taxYear === undefined
          ? {}
          : {
              taxYear:
                command.changes.taxYear === undefined
                  ? previous.taxYear
                  : command.changes.taxYear,
            }),
        ...(previous.contentHash === undefined
          ? {}
          : { contentHash: previous.contentHash }),
        ...(nextErrorMessage === undefined
          ? {}
          : { errorMessage: nextErrorMessage }),
        ...(nextResolution === undefined
          ? {}
          : { resolution: nextResolution }),
      });
      assertDocumentRecordState(updated);

      const prefix = `/documents/${pointerSegment(command.id)}`;
      pushChange(auditChanges, `${prefix}/kind`, previous.kind, updated.kind);
      pushChange(
        auditChanges,
        `${prefix}/status`,
        previous.status,
        updated.status,
      );
      pushChange(
        auditChanges,
        `${prefix}/excerpt`,
        previous.excerpt,
        updated.excerpt,
      );
      pushChange(
        auditChanges,
        `${prefix}/taxYear`,
        previous.taxYear,
        updated.taxYear,
      );
      pushChange(
        auditChanges,
        `${prefix}/errorMessage`,
        previous.errorMessage,
        updated.errorMessage,
      );
      pushChange(
        auditChanges,
        `${prefix}/resolution`,
        previous.resolution,
        updated.resolution,
      );

      documents = [...documents];
      documents[index] = updated;
      invalidatedSection = "income";
      break;
    }

    case "resolve_document": {
      const index = documents.findIndex(({ id }) => id === command.id);
      if (index < 0) {
        throw new ReturnEntityNotFoundError("document", command.id);
      }
      const previous = documents[index];
      if (
        !["needs_review", "unsupported", "error"].includes(previous.status)
      ) {
        throw new ReturnCommandConflictError(
          "Only a document requiring attention can be resolved.",
        );
      }
      const resolution = {
        disposition: command.disposition,
        resolvedAt: timestamp,
      };
      const updated = DocumentRecordSchema.parse({
        ...previous,
        resolution,
      });
      const path = `/documents/${pointerSegment(command.id)}/resolution`;
      pushChange(auditChanges, path, previous.resolution, resolution);

      documents = [...documents];
      documents[index] = updated;
      invalidatedSection = "income";
      break;
    }

    case "add_proposal": {
      const proposal = command.proposal;
      if (proposal.baseRevision > currentRevision) {
        throw new StaleProposalError(
          proposal.id,
          `Proposal base revision ${proposal.baseRevision} is newer than current revision ${currentRevision}.`,
        );
      }
      assertProposalStructure(workspace, proposal);
      assertProposalStillApplies(workspace, proposal);
      const path = `/proposals/${pointerSegment(proposal.id)}`;
      pushChange(auditChanges, path, null, proposal);
      proposals = [...proposals, proposal];
      invalidatedSection = "income";
      break;
    }

    case "accept_proposal": {
      const proposalIndex = proposals.findIndex(({ id }) => id === command.id);
      const proposal = proposals[proposalIndex];
      if (!proposal) {
        throw new ReturnEntityNotFoundError("proposal", command.id);
      }
      assertProposalStructure(workspace, proposal);
      assertProposalStillApplies(workspace, proposal);

      for (const change of proposal.changes) {
        if (change.operation === "add_w2") {
          const proposed = AgentW2ValueSchema.parse(change.proposedValue);
          assertAgentOwnerIsSupported(taxReturn, proposed.owner);
          const id = createDomainId("w2", dependencies);
          if (taxReturn.income.w2s.some((entry) => entry.id === id)) {
            throw new ReturnCommandConflictError(
              `A W-2 entry with id "${id}" already exists.`,
            );
          }
          const entry = W2IncomeSchema.parse({ ...proposed, id });
          const prefix = `/income/w2s/${pointerSegment(id)}`;
          const fieldPaths = [
            `${prefix}/owner`,
            `${prefix}/employerName`,
            `${prefix}/box1WagesCents`,
            `${prefix}/box2FederalIncomeTaxWithheldCents`,
          ];
          pushChange(auditChanges, prefix, null, entry);
          taxReturn = {
            ...taxReturn,
            income: {
              ...taxReturn.income,
              w2s: [...taxReturn.income.w2s, entry],
            },
          };
          changedFieldPaths.push(...fieldPaths);
          for (const path of fieldPaths) {
            proposalFieldMeta[path] = acceptedProposalFieldMeta(
              proposal,
              change,
              eventId,
            );
          }
          continue;
        }

        if (change.operation === "add_interest") {
          const proposed = AgentInterestValueSchema.parse(change.proposedValue);
          assertAgentOwnerIsSupported(taxReturn, proposed.owner);
          const id = createDomainId("interest", dependencies);
          if (taxReturn.income.interest.some((entry) => entry.id === id)) {
            throw new ReturnCommandConflictError(
              `An interest entry with id "${id}" already exists.`,
            );
          }
          const entry = InterestIncomeSchema.parse({ ...proposed, id });
          const prefix = `/income/interest/${pointerSegment(id)}`;
          const fieldPaths = [
            `${prefix}/owner`,
            `${prefix}/payerName`,
            `${prefix}/sourceKind`,
            `${prefix}/box1TaxableInterestCents`,
            `${prefix}/box4FederalIncomeTaxWithheldCents`,
          ];
          pushChange(auditChanges, prefix, null, entry);
          taxReturn = {
            ...taxReturn,
            income: {
              ...taxReturn.income,
              interest: [...taxReturn.income.interest, entry],
            },
          };
          changedFieldPaths.push(...fieldPaths);
          for (const path of fieldPaths) {
            proposalFieldMeta[path] = acceptedProposalFieldMeta(
              proposal,
              change,
              eventId,
            );
          }
          continue;
        }

        const target = parseAllowedSetField(change);
        const proposedValue = parseAgentFieldValue(
          target,
          change.proposedValue,
        );
        if (target.field === "owner") {
          assertAgentOwnerIsSupported(
            taxReturn,
            proposedValue as "taxpayer" | "spouse",
          );
        }
        const previousValue = currentAgentFieldValue(taxReturn, target);
        pushChange(
          auditChanges,
          change.path,
          previousValue,
          proposedValue,
        );

        if (target.collection === "w2s") {
          const index = taxReturn.income.w2s.findIndex(
            ({ id }) => id === target.id,
          );
          const entries = [...taxReturn.income.w2s];
          entries[index] = W2IncomeSchema.parse({
            ...entries[index],
            [target.field]: proposedValue,
          });
          taxReturn = {
            ...taxReturn,
            income: { ...taxReturn.income, w2s: entries },
          };
        } else {
          const index = taxReturn.income.interest.findIndex(
            ({ id }) => id === target.id,
          );
          const entries = [...taxReturn.income.interest];
          entries[index] = InterestIncomeSchema.parse({
            ...entries[index],
            [target.field]: proposedValue,
          });
          taxReturn = {
            ...taxReturn,
            income: { ...taxReturn.income, interest: entries },
          };
        }
        changedFieldPaths.push(change.path);
        proposalFieldMeta[change.path] = acceptedProposalFieldMeta(
          proposal,
          change,
          eventId,
        );
      }

      const accepted = AgentProposalSchema.parse({
        ...proposal,
        status: "accepted",
        resolvedAt: timestamp,
        resolutionReason: "accepted",
      });
      const proposalPrefix = `/proposals/${pointerSegment(proposal.id)}`;
      pushChange(
        auditChanges,
        `${proposalPrefix}/status`,
        proposal.status,
        accepted.status,
      );
      pushChange(
        auditChanges,
        `${proposalPrefix}/resolvedAt`,
        proposal.resolvedAt,
        accepted.resolvedAt,
      );
      pushChange(
        auditChanges,
        `${proposalPrefix}/resolutionReason`,
        proposal.resolutionReason,
        accepted.resolutionReason,
      );
      proposals = [...proposals];
      proposals[proposalIndex] = accepted;
      invalidatedSection = "income";
      break;
    }

    case "reject_proposal": {
      const proposalIndex = proposals.findIndex(({ id }) => id === command.id);
      const proposal = proposals[proposalIndex];
      if (!proposal) {
        throw new ReturnEntityNotFoundError("proposal", command.id);
      }
      const rejected = AgentProposalSchema.parse({
        ...proposal,
        status: "rejected",
        resolvedAt: timestamp,
        resolutionReason: "rejected",
      });
      const prefix = `/proposals/${pointerSegment(proposal.id)}`;
      pushChange(
        auditChanges,
        `${prefix}/status`,
        proposal.status,
        rejected.status,
      );
      pushChange(
        auditChanges,
        `${prefix}/resolvedAt`,
        proposal.resolvedAt,
        rejected.resolvedAt,
      );
      pushChange(
        auditChanges,
        `${prefix}/resolutionReason`,
        proposal.resolutionReason,
        rejected.resolutionReason,
      );
      proposals = [...proposals];
      proposals[proposalIndex] = rejected;
      invalidatedSection = "income";
      break;
    }

    case "set_review_section": {
      const sections = new Set(taxReturn.review.confirmedSections);
      if (command.confirmed) {
        sections.add(command.section);
      } else {
        sections.delete(command.section);
      }
      const confirmedSections = [...sections];
      pushChange(
        auditChanges,
        "/review/confirmedSections",
        taxReturn.review.confirmedSections,
        confirmedSections,
      );
      taxReturn = {
        ...taxReturn,
        review: { ...taxReturn.review, confirmedSections },
      };
      if (!command.confirmed) {
        invalidatedSection = command.section;
      }
      break;
    }

    case "mark_reviewed": {
      assertWorkspaceReadyForReview(
        workspace,
        taxReturn,
        documents,
        proposals,
      );
      pushChange(
        auditChanges,
        "/review/lastReviewedAt",
        taxReturn.review.lastReviewedAt,
        timestamp,
      );
      taxReturn = {
        ...taxReturn,
        review: { ...taxReturn.review, lastReviewedAt: timestamp },
      };
      break;
    }

    case "set_status": {
      if (command.status !== "draft") {
        assertWorkspaceReadyForReview(
          workspace,
          taxReturn,
          documents,
          proposals,
        );
      }
      if (command.status === "complete" && !taxReturn.review.lastReviewedAt) {
        throw new ReturnCommandConflictError(
          "Mark the return reviewed before completing it.",
        );
      }
      pushChange(auditChanges, "/status", taxReturn.status, command.status);
      taxReturn = { ...taxReturn, status: command.status };
      break;
    }
  }

  const actualFieldPaths = changedFieldPaths.filter((path) =>
    auditChanges.some(
      (change) =>
        !change.path.startsWith("/review/") &&
        change.path !== "/status" &&
        fieldPathsOverlap(change.path, path),
    ),
  );

  const reviewContextChanged = auditChanges.some(
    (change) =>
      change.path.startsWith("/documents/") ||
      change.path.startsWith("/proposals/"),
  );

  if (
    invalidatedSection &&
    (actualFieldPaths.length > 0 ||
      command.type === "set_review_section" ||
      reviewContextChanged)
  ) {
    taxReturn = invalidateReview(
      taxReturn,
      invalidatedSection,
      auditChanges,
    );
  }

  if (auditChanges.length === 0) {
    return workspaceInput;
  }

  const fieldMeta = { ...taxReturn.fieldMeta };
  for (const prefix of removedFieldPrefixes) {
    for (const path of Object.keys(fieldMeta)) {
      if (fieldPathsOverlap(path, prefix)) {
        delete fieldMeta[path];
      }
    }
  }
  for (const path of actualFieldPaths) {
    if (!removedFieldPrefixes.some((prefix) => fieldPathsOverlap(path, prefix))) {
      fieldMeta[path] =
        proposalFieldMeta[path] ?? createFieldMeta(command, eventId);
    }
  }

  taxReturn = {
    ...taxReturn,
    revision: currentRevision + 1,
    updatedAt: timestamp,
    fieldMeta,
  };

  const actor =
    command.actor ?? (command.type === "add_proposal" ? "agent" : "manual");
  if (actor === "manual" && actualFieldPaths.length > 0) {
    proposals = supersedeManualOverlaps(
      proposals,
      actualFieldPaths,
      timestamp,
      auditChanges,
    );
  }

  const proposalId =
    command.type === "add_proposal"
      ? command.proposal.id
      : command.type === "accept_proposal" || command.type === "reject_proposal"
        ? command.id
        : command.proposalId;

  return ReturnWorkspaceSchema.parse({
    ...workspace,
    return: taxReturn,
    documents,
    proposals,
    auditEvents: [
      ...workspace.auditEvents,
      {
        id: eventId,
        revision: currentRevision + 1,
        actor,
        commandType: command.type,
        summary: summaryForCommand(command),
        changes: auditChanges,
        ...(proposalId ? { proposalId } : {}),
        createdAt: timestamp,
      },
    ],
  });
}
