"use client";

import {
  ArrowRight,
  CaretDown,
  CheckCircle,
  FileImage,
  FilePdf,
  FileText,
  ShieldCheck,
  SpinnerGap,
  UploadSimple,
  WarningCircle,
} from "@phosphor-icons/react";
import Link from "next/link";
import {
  type ChangeEvent,
  type DragEvent,
  useRef,
  useState,
} from "react";

import { RuleBasedTaxAgent } from "@/domain/agent/rule-based-agent";
import { fromBrowserFile } from "@/domain/documents/browser-file";
import { processDocumentSelection } from "@/domain/documents/process-document";
import { DocumentValidationError } from "@/domain/documents/validation";
import {
  ReturnCommandConflictError,
  StaleRevisionError,
} from "@/domain/tax-return/commands";
import type {
  DocumentRecord,
  DocumentResolutionDisposition,
  PersonRole,
} from "@/domain/tax-return/model";
import { useReturnStore } from "@/stores/return-store-context";
import { AgentPanel } from "./agent-panel";

const ACCEPTED_FILE_TYPES =
  ".pdf,.jpg,.jpeg,.png,.webp,.gif,.tif,.tiff,.heic,.heif,.txt,.csv,application/pdf,image/jpeg,image/png,image/webp,image/gif,image/tiff,image/heic,image/heif,text/plain,text/csv";

const SAMPLE_W2_TEXT = `Form W-2 Wage and Tax Statement 2025
c Employer's name: Northstar Community Library
e Employee's name: Jordan Lee
1 Wages, tips, other compensation: $65,430.00
2 Federal income tax withheld: $7,892.00
`;

const TAX_AGENT = new RuleBasedTaxAgent();

const DOCUMENT_KIND_LABELS: Record<DocumentRecord["kind"], string> = {
  w2: "W-2",
  "1099-int": "1099-INT",
  "interest-statement": "Interest statement",
  payslip: "Payslip",
  unknown: "Unrecognized document",
};

const DOCUMENT_STATUS_LABELS: Record<DocumentRecord["status"], string> = {
  queued: "Waiting to process",
  processing: "Checking document",
  processed: "Text checked, ready for review",
  needs_review: "Needs manual review",
  unsupported: "Unsupported document",
  error: "Processing error",
};

const DATE_FORMATTER = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  timeZone: "UTC",
});

type Feedback = {
  tone: "success" | "warning";
  message: string;
};

function pluralize(count: number, singular: string, plural = `${singular}s`) {
  return count === 1 ? singular : plural;
}

function createSampleW2File() {
  return new File([SAMPLE_W2_TEXT], "sample-2025-w2.txt", {
    type: "text/plain",
  });
}

function formatFileSize(sizeBytes: number) {
  if (sizeBytes < 1024) {
    return `${sizeBytes} B`;
  }
  if (sizeBytes < 1024 * 1024) {
    return `${Math.ceil(sizeBytes / 1024)} KB`;
  }
  return `${(sizeBytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatUploadedAt(uploadedAt: string) {
  const date = new Date(uploadedAt);
  return Number.isNaN(date.getTime())
    ? "Date unavailable"
    : DATE_FORMATTER.format(date);
}

function getProcessingErrorMessage(error: unknown, savedCount: number) {
  const partialSave =
    savedCount > 0
      ? ` ${savedCount} ${pluralize(savedCount, "document")} may already be saved below.`
      : "";

  if (error instanceof DocumentValidationError) {
    const fileName = error.fileName ? `${error.fileName}: ` : "";
    switch (error.code) {
      case "too_many_files":
        return "Choose no more than 5 files at a time, then try again.";
      case "file_too_large":
        return `${fileName}This file is larger than 8 MB. Choose a smaller copy and try again.`;
      case "empty_file":
        return `${fileName}This file is empty. Choose a complete document and try again.`;
      case "file_signature_mismatch":
      case "media_type_mismatch":
        return `${fileName}The file contents do not match its format. Export a fresh PDF, image, TXT, or CSV copy and try again.`;
      case "unsupported_file_type":
      case "executable_file":
        return `${fileName}This file type is not accepted. Use a PDF, common image, TXT, or CSV file.`;
      case "file_read_failed":
      case "file_size_mismatch":
        return `${fileName}The browser could not read this file safely. Choose the file again or export a fresh copy.`;
      default:
        return `${fileName}${error.message} Choose a different file and try again.`;
    }
  }

  if (error instanceof StaleRevisionError) {
    return `Your return changed while these files were being processed.${partialSave} Review the document list, then choose any missing files again.`;
  }

  if (error instanceof ReturnCommandConflictError) {
    return `These results conflict with the latest return.${partialSave} Review the saved documents, then try the missing files again.`;
  }

  return `Zenzei could not finish checking these files.${partialSave} Try again with a fresh PDF, image, TXT, or CSV copy.`;
}

function DocumentFileIcon({ document }: { document: DocumentRecord }) {
  const Icon = document.mimeType === "application/pdf"
    ? FilePdf
    : document.mimeType.startsWith("image/")
      ? FileImage
      : FileText;

  return <Icon aria-hidden="true" size={24} weight="regular" />;
}

function DocumentStatus({ document }: { document: DocumentRecord }) {
  const { status, resolution } = document;
  const label = DOCUMENT_STATUS_LABELS[status];

  if (resolution) {
    const resolutionLabel =
      resolution.disposition === "entered_manually"
        ? "Resolved: values entered manually"
        : resolution.disposition === "not_tax_document"
          ? "Resolved: not needed for this return"
          : resolution.disposition === "duplicate"
            ? "Resolved: duplicate document"
            : "Resolved: replaced by another document";
    return (
      <span className="inline-flex items-center gap-1.5 text-sm text-success">
        <CheckCircle aria-hidden="true" size={18} weight="regular" />
        {resolutionLabel}
      </span>
    );
  }

  if (status === "processed") {
    return (
      <span className="inline-flex items-center gap-1.5 text-sm text-success">
        <CheckCircle aria-hidden="true" size={18} weight="regular" />
        {label}
      </span>
    );
  }

  if (status === "queued" || status === "processing") {
    return (
      <span className="inline-flex items-center gap-1.5 text-sm text-primary">
        <SpinnerGap
          aria-hidden="true"
          className="motion-safe:animate-spin"
          size={18}
          weight="regular"
        />
        {label}
      </span>
    );
  }

  const isError = status === "error";
  return (
    <span
      className={`inline-flex items-center gap-1.5 text-sm ${isError ? "text-danger" : "text-warning"}`}
    >
      <WarningCircle aria-hidden="true" size={18} weight="regular" />
      {label}
    </span>
  );
}

function SavedDocumentRow({
  document,
  onResolve,
}: {
  document: DocumentRecord;
  onResolve(disposition: DocumentResolutionDisposition): void;
}) {
  const needsResolution =
    !document.resolution &&
    ["needs_review", "unsupported", "error"].includes(document.status);

  return (
    <li className="py-5 first:pt-0 last:pb-0">
      <div className="flex min-w-0 items-start gap-3 sm:gap-4">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-primary-soft text-primary">
          <DocumentFileIcon document={document} />
        </span>

        <div className="min-w-0 flex-1">
          <p className="break-words font-medium leading-6 text-ink">
            {document.fileName}
          </p>
          <p className="mt-1 text-sm leading-5 text-ink-secondary">
            {DOCUMENT_KIND_LABELS[document.kind]} · {formatFileSize(document.sizeBytes)}
          </p>
          <div className="mt-2">
            <DocumentStatus document={document} />
          </div>

          {needsResolution ? (
            <div className="mt-4 rounded-[12px] bg-warning-soft p-4">
              <p className="text-sm leading-6 text-ink-secondary">
                Tell Zenzei how you handled this document so review can
                continue.
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => onResolve("entered_manually")}
                  aria-label={`Mark ${document.fileName} as entered manually`}
                  className="inline-flex min-h-11 items-center justify-center rounded-full bg-primary px-4 text-sm font-semibold text-on-primary outline-none hover:bg-primary-hover focus-visible:ring-4 focus-visible:ring-focus-ring"
                >
                  Entered manually
                </button>
                <button
                  type="button"
                  onClick={() => onResolve("not_tax_document")}
                  aria-label={`Mark ${document.fileName} as not needed for this return`}
                  className="inline-flex min-h-11 items-center justify-center rounded-full border border-border-strong bg-surface px-4 text-sm font-semibold text-ink outline-none hover:border-primary hover:bg-background focus-visible:ring-4 focus-visible:ring-focus-ring"
                >
                  Not needed
                </button>
              </div>
            </div>
          ) : null}

          <details className="group mt-3">
            <summary
              aria-label={`View details for ${document.fileName}`}
              className="inline-flex min-h-11 cursor-pointer list-none items-center gap-1.5 rounded-lg pr-2 text-sm font-medium text-ink-secondary outline-none transition-colors duration-180 hover:text-ink focus-visible:ring-4 focus-visible:ring-focus-ring [&::-webkit-details-marker]:hidden"
            >
              View details
              <CaretDown
                aria-hidden="true"
                className="transition-transform duration-180 group-open:rotate-180 motion-reduce:transition-none"
                size={16}
                weight="regular"
              />
            </summary>

            <div className="border-t border-border pt-3 text-sm leading-6 text-ink-secondary">
              <dl className="grid gap-x-6 gap-y-2 sm:grid-cols-2">
                <div>
                  <dt className="text-ink-tertiary">File type</dt>
                  <dd className="break-words text-ink-secondary">
                    {document.mimeType}
                  </dd>
                </div>
                <div>
                  <dt className="text-ink-tertiary">Added</dt>
                  <dd>{formatUploadedAt(document.uploadedAt)}</dd>
                </div>
                {document.taxYear ? (
                  <div>
                    <dt className="text-ink-tertiary">Detected tax year</dt>
                    <dd>{document.taxYear}</dd>
                  </div>
                ) : null}
              </dl>

              {document.excerpt ? (
                <div className="mt-3">
                  <p className="font-medium text-ink">Saved excerpt</p>
                  <p className="mt-1 whitespace-pre-wrap break-words">
                    {document.excerpt}
                  </p>
                </div>
              ) : (
                <p className="mt-3">
                  {document.mimeType === "application/pdf" || document.mimeType.startsWith("image/")
                    ? "This alpha saved the file metadata but did not read its contents. Enter the values manually, or use a TXT or CSV export."
                    : "No text excerpt was saved. Use a fresh TXT or CSV export, or enter the values manually."}
                </p>
              )}

              {document.errorMessage ? (
                <p className="mt-3 text-danger">{document.errorMessage}</p>
              ) : null}
            </div>
          </details>
        </div>
      </div>
    </li>
  );
}

export function DocumentsStep() {
  const { workspace, hydrated, dispatch } = useReturnStore();
  const [selectedOwner, setSelectedOwner] = useState<PersonRole>("taxpayer");
  const [isDragging, setIsDragging] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const dragDepthRef = useRef(0);
  const errorRef = useRef<HTMLDivElement>(null);

  const filingStatus = workspace.return.household.filingStatus;
  const spouseAllowed = filingStatus !== "single";
  const effectiveOwner: PersonRole = spouseAllowed ? selectedOwner : "taxpayer";
  const documents = workspace.documents;
  const canChooseFiles = hydrated && !isProcessing;

  async function processFiles(files: File[]) {
    if (!hydrated || isProcessing || files.length === 0) {
      return;
    }

    setIsProcessing(true);
    setErrorMessage(null);
    setFeedback(null);
    let savedCount = 0;

    try {
      const { documents: processedDocuments } =
        await processDocumentSelection(files.map(fromBrowserFile));
      let workingWorkspace = workspace;

      for (const processedDocument of processedDocuments) {
        workingWorkspace = dispatch({
          type: "add_document",
          expectedRevision: workingWorkspace.return.revision,
          actor: "system",
          origin: "document",
          document: processedDocument.metadata,
        });
        savedCount += 1;
      }

      const ownerByDocument = Object.fromEntries(
        processedDocuments.map((document) => [
          document.metadata.id,
          effectiveOwner,
        ]),
      );
      const analysisWorkspace = workingWorkspace;
      const analysis = await TAX_AGENT.analyze({
        workspace: analysisWorkspace,
        documents: processedDocuments,
        documentOwners: ownerByDocument,
      });

      for (const proposal of analysis.proposals) {
        workingWorkspace = dispatch({
          type: "add_proposal",
          expectedRevision: workingWorkspace.return.revision,
          actor: "agent",
          proposal,
        });
      }

      const processedCount = processedDocuments.length;
      const proposalCount = analysis.proposals.length;
      const needsReviewCount = processedDocuments.filter(
        (document) => document.metadata.status === "needs_review",
      ).length;

      if (proposalCount > 0) {
        setFeedback({
          tone: "success",
          message: `${processedCount} ${pluralize(processedCount, "document")} processed. Zenzei prepared ${proposalCount} ${pluralize(proposalCount, "suggestion")} for review.`,
        });
      } else if (needsReviewCount > 0) {
        setFeedback({
          tone: "warning",
          message: `${processedCount} ${pluralize(processedCount, "document")} saved, but no complete tax values were found. Open the details below, then use a TXT or CSV export or enter the values manually.`,
        });
      } else {
        setFeedback({
          tone: "warning",
          message: `${processedCount} ${pluralize(processedCount, "document")} saved. Zenzei did not create a new suggestion. Confirm the owner and filing status, or continue with manual entry.`,
        });
      }
    } catch (error) {
      setErrorMessage(getProcessingErrorMessage(error, savedCount));
      requestAnimationFrame(() => errorRef.current?.focus());
    } finally {
      setIsProcessing(false);
    }
  }

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.currentTarget.files ?? []);
    event.currentTarget.value = "";
    void processFiles(files);
  }

  function handleDragEnter(event: DragEvent<HTMLLabelElement>) {
    event.preventDefault();
    if (!canChooseFiles) {
      return;
    }
    dragDepthRef.current += 1;
    setIsDragging(true);
  }

  function handleDragOver(event: DragEvent<HTMLLabelElement>) {
    event.preventDefault();
    if (canChooseFiles) {
      event.dataTransfer.dropEffect = "copy";
    }
  }

  function handleDragLeave(event: DragEvent<HTMLLabelElement>) {
    event.preventDefault();
    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
    if (dragDepthRef.current === 0) {
      setIsDragging(false);
    }
  }

  function handleDrop(event: DragEvent<HTMLLabelElement>) {
    event.preventDefault();
    dragDepthRef.current = 0;
    setIsDragging(false);
    if (!canChooseFiles) {
      return;
    }
    void processFiles(Array.from(event.dataTransfer.files));
  }

  function resolveDocument(
    id: string,
    disposition: DocumentResolutionDisposition,
  ) {
    setErrorMessage(null);
    setFeedback(null);
    try {
      dispatch({
        type: "resolve_document",
        expectedRevision: workspace.return.revision,
        id,
        disposition,
      });
      setFeedback({
        tone: "success",
        message:
          disposition === "entered_manually"
            ? "Document resolved as entered manually. Its record remains attached to this return."
            : "Document marked as not needed. Its record remains attached to this return.",
      });
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "This document could not be resolved. Review the latest document list and try again.",
      );
      requestAnimationFrame(() => errorRef.current?.focus());
    }
  }

  return (
    <div className="mx-auto w-full max-w-4xl" aria-busy={isProcessing}>
      <p className="sr-only" role="status" aria-live="polite">
        {isProcessing ? "Checking selected documents on this device." : ""}
      </p>

      <header>
        <h1 className="font-display text-balance text-[36px] font-extrabold leading-[1.05] tracking-[-0.03em] text-ink sm:text-[46px]">
          Add your tax documents
        </h1>
        <p className="mt-4 max-w-[62ch] text-base leading-7 text-ink-secondary sm:text-lg">
          Add W-2s, interest statements, or payslips. Zenzei can read TXT and CSV exports on this device; PDFs and images stay attached for manual review.
        </p>
      </header>

      <div className="mt-8 max-w-md">
        <label htmlFor="document-owner" className="text-sm font-medium text-ink">
          Whose documents are these?
        </label>
        <select
          id="document-owner"
          className="mt-2 min-h-12 w-full rounded-[12px] border border-border-strong bg-surface px-4 text-base text-ink outline-none transition-colors duration-150 hover:border-primary disabled:cursor-not-allowed disabled:opacity-50 focus-visible:border-primary focus-visible:ring-4 focus-visible:ring-focus-ring"
          value={effectiveOwner}
          onChange={(event) => setSelectedOwner(event.target.value as PersonRole)}
          disabled={isProcessing}
          aria-describedby="document-owner-help"
        >
          <option value="taxpayer">
            Taxpayer{workspace.return.household.taxpayerName ? `: ${workspace.return.household.taxpayerName}` : " (you)"}
          </option>
          {spouseAllowed ? (
            <option value="spouse">
              Spouse{workspace.return.household.spouseName ? `: ${workspace.return.household.spouseName}` : ""}
            </option>
          ) : null}
        </select>
        <p id="document-owner-help" className="mt-2 text-sm leading-5 text-ink-secondary">
          {filingStatus === "single"
            ? "Single returns assign documents to the taxpayer."
            : filingStatus === "married_filing_jointly"
              ? "All files in this batch will use this owner."
              : "Choose the owner now. You can confirm filing status in Basics."}
        </p>
      </div>

      <section className="mt-8" aria-labelledby="document-upload-title">
        <h2 id="document-upload-title" className="sr-only">
          Upload documents
        </h2>

        <label
          className={`relative flex min-h-64 w-full flex-col items-center justify-center rounded-[22px] border-[1.5px] border-dashed p-8 text-center outline-none transition-[background-color,border-color,transform] duration-150 focus-within:ring-4 focus-within:ring-focus-ring sm:min-h-[280px] sm:p-10 ${
            isDragging
              ? "-translate-y-0.5 border-primary bg-primary-soft"
              : "border-border-strong bg-surface hover:-translate-y-0.5 hover:border-primary hover:bg-background"
          } ${canChooseFiles ? "cursor-pointer" : "cursor-not-allowed opacity-70"}`}
          onDragEnter={handleDragEnter}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
        >
          <input
            className="absolute inset-0 h-full w-full cursor-pointer opacity-0 disabled:cursor-not-allowed"
            type="file"
            accept={ACCEPTED_FILE_TYPES}
            multiple
            disabled={!canChooseFiles}
            onChange={handleFileChange}
            aria-label="Choose tax documents"
            aria-describedby="document-file-limits"
          />

          <span className="flex size-16 items-center justify-center rounded-full bg-primary-soft text-primary shadow-[var(--shadow-primary)] dark:shadow-none">
            {isProcessing ? (
              <SpinnerGap
                aria-hidden="true"
                className="motion-safe:animate-spin"
                size={32}
                weight="regular"
              />
            ) : (
              <UploadSimple aria-hidden="true" size={32} weight="bold" />
            )}
          </span>

          <p className="mt-5 font-display text-xl font-bold tracking-[-0.01em] text-ink">
            {isProcessing
              ? "Checking your documents"
              : isDragging
                ? "Drop files to process them"
                : "Drop files here"}
          </p>
          <p className="mt-2 text-base font-semibold text-primary">
            {isProcessing ? "This stays on your device" : "or choose files"}
          </p>
          <p id="document-file-limits" className="mt-4 text-sm leading-6 text-ink-secondary">
            Up to 5 files at a time, 8 MB each. TXT and CSV can be read locally; PDF and image contents are not read in this alpha.
          </p>
        </label>

        <div className="mt-4 flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-center">
          <p className="max-w-[55ch] text-sm leading-6 text-ink-secondary">
            Want to see assisted entry first? The sample adds a demo document
            through the same local parser. Its values affect the return only if
            you accept the suggestion.
          </p>
          <button
            type="button"
            className="inline-flex min-h-12 shrink-0 items-center justify-center gap-2 rounded-full border border-border-strong bg-surface px-5 text-[15px] font-semibold text-ink outline-none transition-[background-color,border-color,opacity,transform] duration-150 hover:border-primary hover:bg-background focus-visible:ring-4 focus-visible:ring-focus-ring active:translate-y-px disabled:pointer-events-none disabled:opacity-45"
            onClick={() => void processFiles([createSampleW2File()])}
            disabled={!canChooseFiles}
          >
            <FileText aria-hidden="true" size={20} weight="regular" />
            Try a sample W-2
          </button>
        </div>
      </section>

      {errorMessage ? (
        <div
          ref={errorRef}
          className="mt-5 flex gap-3 rounded-[12px] bg-danger-soft p-4 text-sm leading-6 text-danger outline-none focus-visible:ring-4 focus-visible:ring-focus-ring"
          role="alert"
          tabIndex={-1}
        >
          <WarningCircle className="mt-0.5 shrink-0" aria-hidden="true" size={20} weight="regular" />
          <p>{errorMessage}</p>
        </div>
      ) : null}

      {feedback ? (
        <div
          className={`mt-5 flex gap-3 rounded-[12px] p-4 text-sm leading-6 ${
            feedback.tone === "success"
              ? "bg-success-soft text-success"
              : "bg-warning-soft text-warning"
          }`}
          role="status"
          aria-live="polite"
        >
          {feedback.tone === "success" ? (
            <CheckCircle className="mt-0.5 shrink-0" aria-hidden="true" size={20} weight="regular" />
          ) : (
            <WarningCircle className="mt-0.5 shrink-0" aria-hidden="true" size={20} weight="regular" />
          )}
          <p>{feedback.message}</p>
        </div>
      ) : null}

      <section className="mt-10" aria-labelledby="saved-documents-title">
        <div className="flex items-end justify-between gap-4">
          <h2 id="saved-documents-title" className="font-display text-xl font-bold tracking-[-0.01em] text-ink">
            Saved documents
          </h2>
          <p className="text-sm text-ink-secondary">
            {hydrated ? `${documents.length} ${pluralize(documents.length, "file")}` : "Loading"}
          </p>
        </div>

        {!hydrated ? (
          <div className="mt-4 border-y border-border py-6 text-sm text-ink-secondary" role="status">
            Loading documents saved on this device.
          </div>
        ) : documents.length === 0 ? (
          <div className="mt-4 border-y border-border py-6">
            <p className="font-medium text-ink">No documents yet</p>
            <p className="mt-1 max-w-[60ch] text-sm leading-6 text-ink-secondary">
              Add a file or try the sample. Documents are optional, so you can also continue and enter values yourself.
            </p>
          </div>
        ) : (
          <ul className="mt-4 divide-y divide-border border-y border-border py-5">
            {documents.map((document) => (
              <SavedDocumentRow
                key={document.id}
                document={document}
                onResolve={(disposition) =>
                  resolveDocument(document.id, disposition)
                }
              />
            ))}
          </ul>
        )}
      </section>

      <div className="no-print mt-10 border-t border-border pt-8 min-[1100px]:hidden">
        <AgentPanel titleId="agent-title-documents-mobile" />
      </div>

      <aside className="mt-10 flex items-start gap-3 border-y border-border py-5" aria-labelledby="document-privacy-title">
        <ShieldCheck className="mt-0.5 shrink-0 text-primary" aria-hidden="true" size={24} weight="regular" />
        <div className="max-w-[68ch]">
          <h2 id="document-privacy-title" className="font-semibold text-ink">
            Saved on this device
          </h2>
          <p className="mt-1 text-sm leading-6 text-ink-secondary">
            This alpha validates and fingerprints file bytes in memory and does not upload them. It saves bounded metadata in your browser, plus short redacted excerpts and extracted values only for TXT and CSV files, then discards the selected file bytes.
          </p>
          <p className="mt-2 text-sm leading-6 text-ink-secondary">
            PDF and image contents are not read in this alpha. Keep them as source records and enter values manually in Income, or use a TXT or CSV export for assisted entry.
          </p>
        </div>
      </aside>

      <footer className="mt-10 flex flex-col gap-4 border-t border-border pt-6 sm:flex-row sm:items-center sm:justify-between">
        <p className="max-w-[48ch] text-sm leading-6 text-ink-secondary">
          Your saved documents and suggestions will still be here when you continue.
        </p>
        {isProcessing ? (
          <span
            className="inline-flex min-h-12 shrink-0 items-center justify-center gap-2 rounded-full bg-primary px-6 text-[15px] font-semibold text-on-primary opacity-45"
            aria-disabled="true"
          >
            Continue to Basics
            <ArrowRight aria-hidden="true" size={20} weight="regular" />
          </span>
        ) : (
          <Link
            href="/return/basics"
            className="inline-flex min-h-12 shrink-0 items-center justify-center gap-2 rounded-full bg-primary px-6 text-[15px] font-semibold text-on-primary outline-none transition-[background-color,transform] duration-150 hover:bg-primary-hover focus-visible:ring-4 focus-visible:ring-focus-ring active:translate-y-px"
          >
            Continue to Basics
            <ArrowRight aria-hidden="true" size={20} weight="regular" />
          </Link>
        )}
      </footer>
    </div>
  );
}
