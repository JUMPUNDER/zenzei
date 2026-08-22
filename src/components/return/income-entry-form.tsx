"use client";

import { CheckIcon, XIcon } from "@phosphor-icons/react";
import { useState, type FormEvent } from "react";

import type {
  FilingStatus,
  InterestIncome,
  InterestSourceKind,
  PersonRole,
  W2Income,
} from "../../domain/tax-return";
import {
  formatCentsForInput,
  parseDollarInputToCents,
} from "../../lib/money-input";

const inputClassName =
  "min-h-12 w-full rounded-[12px] border border-border-strong bg-surface px-4 text-base text-ink outline-none transition-colors placeholder:text-ink-tertiary hover:border-primary focus-visible:border-primary focus-visible:ring-4 focus-visible:ring-focus-ring aria-[invalid=true]:border-danger";
const currencyInputClassName =
  "min-h-12 w-full rounded-[12px] border border-border-strong bg-surface py-2 pl-9 pr-4 font-mono text-base tabular-nums text-ink outline-none transition-colors placeholder:text-ink-tertiary hover:border-primary focus-visible:border-primary focus-visible:ring-4 focus-visible:ring-focus-ring aria-[invalid=true]:border-danger";

interface CommonFormProps {
  filingStatus: FilingStatus | null;
  onCancel(): void;
}

export interface W2FormValue {
  owner: PersonRole;
  employerName: string;
  box1WagesCents: number;
  box2FederalIncomeTaxWithheldCents: number;
}

interface IncomeW2FormProps extends CommonFormProps {
  entry?: W2Income;
  onSave(value: W2FormValue): void;
}

type W2Field = "owner" | "employerName" | "wages" | "withholding";
type W2Errors = Partial<Record<W2Field, string>>;

export interface InterestFormValue {
  owner: PersonRole;
  payerName: string;
  sourceKind: InterestSourceKind;
  box1TaxableInterestCents: number;
  box4FederalIncomeTaxWithheldCents: number;
}

interface IncomeInterestFormProps extends CommonFormProps {
  entry?: InterestIncome;
  onSave(value: InterestFormValue): void;
}

type InterestField =
  | "owner"
  | "payerName"
  | "sourceKind"
  | "interest"
  | "withholding";
type InterestErrors = Partial<Record<InterestField, string>>;

interface OwnerFieldProps {
  id: string;
  value: PersonRole;
  filingStatus: FilingStatus | null;
  error?: string;
  onChange(owner: PersonRole): void;
}

function OwnerField({
  id,
  value,
  filingStatus,
  error,
  onChange,
}: OwnerFieldProps) {
  return (
    <div className="space-y-2">
      <label htmlFor={id} className="block text-sm font-medium text-ink">
        Belongs to
      </label>
      <select
        id={id}
        className={inputClassName}
        value={value}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
        onChange={(event) => onChange(event.target.value as PersonRole)}
      >
        <option value="taxpayer">Taxpayer</option>
        {filingStatus === "married_filing_jointly" ? (
          <option value="spouse">Spouse</option>
        ) : null}
      </select>
      {error ? (
        <p id={`${id}-error`} role="alert" className="text-sm text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}

interface CurrencyFieldProps {
  id: string;
  label: string;
  value: string;
  error?: string;
  helper?: string;
  onChange(value: string): void;
  onBlur(): void;
}

function CurrencyField({
  id,
  label,
  value,
  error,
  helper = "Enter dollars and cents, for example 1,250.75.",
  onChange,
  onBlur,
}: CurrencyFieldProps) {
  const helperId = `${id}-helper`;
  const errorId = `${id}-error`;

  return (
    <div className="space-y-2">
      <label htmlFor={id} className="block text-sm font-medium text-ink">
        {label}
      </label>
      <div className="relative">
        <span
          className="pointer-events-none absolute inset-y-0 left-4 flex items-center text-base text-ink-secondary"
          aria-hidden="true"
        >
          $
        </span>
        <input
          id={id}
          className={currencyInputClassName}
          value={value}
          inputMode="decimal"
          maxLength={24}
          autoComplete="off"
          placeholder="0.00"
          aria-invalid={error ? true : undefined}
          aria-describedby={`${helperId}${error ? ` ${errorId}` : ""}`}
          onChange={(event) => onChange(event.target.value)}
          onBlur={onBlur}
        />
      </div>
      <p id={helperId} className="text-sm leading-6 text-ink-secondary">
        {helper}
      </p>
      {error ? (
        <p id={errorId} role="alert" className="text-sm leading-6 text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}

function moneyError(value: string, label: string): string | undefined {
  if (!value.trim()) {
    return `Enter ${label}.`;
  }
  return parseDollarInputToCents(value) === null
    ? "Use a non-negative dollar amount with no more than two decimal places."
    : undefined;
}

function focusField(id: string) {
  requestAnimationFrame(() => document.getElementById(id)?.focus());
}

function FormActions({
  isSaving,
  saveLabel,
  onCancel,
}: {
  isSaving: boolean;
  saveLabel: string;
  onCancel(): void;
}) {
  return (
    <div className="flex flex-col-reverse gap-3 border-t border-border pt-5 sm:flex-row sm:justify-end">
      <button
        type="button"
        className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full border border-border-strong bg-surface px-5 text-[15px] font-semibold text-ink transition-colors hover:border-primary hover:bg-background focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-focus-ring active:translate-y-px"
        onClick={onCancel}
      >
        <XIcon size={18} weight="regular" aria-hidden="true" />
        Cancel
      </button>
      <button
        type="submit"
        className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-primary px-5 text-[15px] font-semibold text-on-primary shadow-[var(--shadow-primary-strong)] transition-colors hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-focus-ring active:translate-y-px disabled:cursor-not-allowed disabled:opacity-50 dark:shadow-none"
        disabled={isSaving}
      >
        <CheckIcon size={18} weight="regular" aria-hidden="true" />
        {isSaving ? "Saving" : saveLabel}
      </button>
    </div>
  );
}

export function IncomeW2Form({
  entry,
  filingStatus,
  onSave,
  onCancel,
}: IncomeW2FormProps) {
  const [owner, setOwner] = useState<PersonRole>(entry?.owner ?? "taxpayer");
  const [employerName, setEmployerName] = useState(entry?.employerName ?? "");
  const [wages, setWages] = useState(
    entry ? formatCentsForInput(entry.box1WagesCents) : "",
  );
  const [withholding, setWithholding] = useState(
    entry
      ? formatCentsForInput(entry.box2FederalIncomeTaxWithheldCents)
      : "",
  );
  const [errors, setErrors] = useState<W2Errors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  function setFieldError(field: W2Field, message: string | undefined) {
    setErrors((current) => ({ ...current, [field]: message }));
  }

  function validate(): W2Errors {
    const nextErrors: W2Errors = {};
    if (!employerName.trim()) {
      nextErrors.employerName = "Enter the employer's name.";
    }
    nextErrors.wages = moneyError(wages, "Box 1 wages");
    nextErrors.withholding = moneyError(withholding, "Box 2 withholding");
    return Object.fromEntries(
      Object.entries(nextErrors).filter(([, message]) => message !== undefined),
    ) as W2Errors;
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextErrors = validate();
    setErrors(nextErrors);
    setSubmitError(null);
    const firstError = (["employerName", "wages", "withholding"] as W2Field[]).find(
      (field) => nextErrors[field],
    );
    if (firstError) {
      focusField(`w2-${firstError}`);
      return;
    }

    const wagesCents = parseDollarInputToCents(wages);
    const withholdingCents = parseDollarInputToCents(withholding);
    if (wagesCents === null || withholdingCents === null) {
      return;
    }

    setIsSaving(true);
    try {
      onSave({
        owner,
        employerName: employerName.trim(),
        box1WagesCents: wagesCents,
        box2FederalIncomeTaxWithheldCents: withholdingCents,
      });
    } catch {
      setSubmitError(
        "This W-2 could not be saved because the return changed. Review the values and try again.",
      );
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <form
      className="space-y-6 rounded-[18px] bg-surface p-5 sm:p-6"
      noValidate
      onSubmit={handleSubmit}
    >
      <div className="space-y-1">
        <h3 className="font-display text-xl font-bold tracking-[-0.01em] text-ink">
          {entry ? "Edit W-2" : "Add a W-2"}
        </h3>
        <p className="text-sm leading-6 text-ink-secondary">
          Copy Box 1 and Box 2 exactly from the form.
        </p>
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <OwnerField
          id="w2-owner"
          value={owner}
          filingStatus={filingStatus}
          error={errors.owner}
          onChange={(value) => {
            setOwner(value);
            setFieldError("owner", undefined);
            setSubmitError(null);
          }}
        />
        <div className="space-y-2 sm:col-span-2">
          <label htmlFor="w2-employerName" className="block text-sm font-medium text-ink">
            Employer name
          </label>
          <input
            id="w2-employerName"
            className={inputClassName}
            value={employerName}
            autoFocus
            maxLength={200}
            autoComplete="organization"
            aria-invalid={errors.employerName ? true : undefined}
            aria-describedby={errors.employerName ? "w2-employerName-error" : undefined}
            onChange={(event) => {
              setEmployerName(event.target.value);
              setSubmitError(null);
            }}
            onBlur={() =>
              setFieldError(
                "employerName",
                employerName.trim() ? undefined : "Enter the employer's name.",
              )
            }
          />
          {errors.employerName ? (
            <p id="w2-employerName-error" role="alert" className="text-sm text-danger">
              {errors.employerName}
            </p>
          ) : null}
        </div>
        <CurrencyField
          id="w2-wages"
          label="Box 1 wages, tips, and other compensation"
          value={wages}
          error={errors.wages}
          onChange={(value) => {
            setWages(value);
            setSubmitError(null);
          }}
          onBlur={() => setFieldError("wages", moneyError(wages, "Box 1 wages"))}
        />
        <CurrencyField
          id="w2-withholding"
          label="Box 2 federal income tax withheld"
          value={withholding}
          error={errors.withholding}
          onChange={(value) => {
            setWithholding(value);
            setSubmitError(null);
          }}
          onBlur={() =>
            setFieldError(
              "withholding",
              moneyError(withholding, "Box 2 withholding"),
            )
          }
        />
      </div>
      {submitError ? (
        <p role="alert" className="text-sm leading-6 text-danger">
          {submitError}
        </p>
      ) : null}
      <FormActions
        isSaving={isSaving}
        saveLabel={entry ? "Save W-2" : "Add W-2"}
        onCancel={onCancel}
      />
    </form>
  );
}

export function IncomeInterestForm({
  entry,
  filingStatus,
  onSave,
  onCancel,
}: IncomeInterestFormProps) {
  const [owner, setOwner] = useState<PersonRole>(entry?.owner ?? "taxpayer");
  const [payerName, setPayerName] = useState(entry?.payerName ?? "");
  const [sourceKind, setSourceKind] = useState<InterestSourceKind>(
    entry?.sourceKind ?? "manual",
  );
  const [interest, setInterest] = useState(
    entry ? formatCentsForInput(entry.box1TaxableInterestCents) : "",
  );
  const [withholding, setWithholding] = useState(
    entry
      ? formatCentsForInput(entry.box4FederalIncomeTaxWithheldCents)
      : "0.00",
  );
  const [errors, setErrors] = useState<InterestErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  function setFieldError(
    field: InterestField,
    message: string | undefined,
  ) {
    setErrors((current) => ({ ...current, [field]: message }));
  }

  function validate(): InterestErrors {
    const nextErrors: InterestErrors = {};
    if (!payerName.trim()) {
      nextErrors.payerName = "Enter the bank or payer name.";
    }
    nextErrors.interest = moneyError(interest, "taxable interest");
    nextErrors.withholding = moneyError(
      withholding,
      "federal withholding, or enter 0",
    );
    return Object.fromEntries(
      Object.entries(nextErrors).filter(([, message]) => message !== undefined),
    ) as InterestErrors;
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextErrors = validate();
    setErrors(nextErrors);
    setSubmitError(null);
    const firstError = (["payerName", "interest", "withholding"] as InterestField[]).find(
      (field) => nextErrors[field],
    );
    if (firstError) {
      focusField(`interest-${firstError}`);
      return;
    }

    const interestCents = parseDollarInputToCents(interest);
    const withholdingCents = parseDollarInputToCents(withholding);
    if (interestCents === null || withholdingCents === null) {
      return;
    }

    setIsSaving(true);
    try {
      onSave({
        owner,
        payerName: payerName.trim(),
        sourceKind,
        box1TaxableInterestCents: interestCents,
        box4FederalIncomeTaxWithheldCents: withholdingCents,
      });
    } catch {
      setSubmitError(
        "This interest entry could not be saved because the return changed. Review the values and try again.",
      );
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <form
      className="space-y-6 rounded-[18px] bg-surface p-5 sm:p-6"
      noValidate
      onSubmit={handleSubmit}
    >
      <div className="space-y-1">
        <h3 className="font-display text-xl font-bold tracking-[-0.01em] text-ink">
          {entry ? "Edit taxable interest" : "Add taxable interest"}
        </h3>
        <p className="text-sm leading-6 text-ink-secondary">
          Use the taxable amount, usually Box 1 on Form 1099-INT.
        </p>
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <OwnerField
          id="interest-owner"
          value={owner}
          filingStatus={filingStatus}
          error={errors.owner}
          onChange={(value) => {
            setOwner(value);
            setFieldError("owner", undefined);
            setSubmitError(null);
          }}
        />
        <div className="space-y-2">
          <label htmlFor="interest-sourceKind" className="block text-sm font-medium text-ink">
            Source type
          </label>
          <select
            id="interest-sourceKind"
            className={inputClassName}
            value={sourceKind}
            onChange={(event) => {
              setSourceKind(event.target.value as InterestSourceKind);
              setSubmitError(null);
            }}
          >
            <option value="manual">Manual entry</option>
            <option value="1099-int">Form 1099-INT</option>
            <option value="interest-statement">Interest statement</option>
          </select>
        </div>
        <div className="space-y-2 sm:col-span-2">
          <label htmlFor="interest-payerName" className="block text-sm font-medium text-ink">
            Bank or payer name
          </label>
          <input
            id="interest-payerName"
            className={inputClassName}
            value={payerName}
            autoFocus
            maxLength={200}
            autoComplete="organization"
            aria-invalid={errors.payerName ? true : undefined}
            aria-describedby={errors.payerName ? "interest-payerName-error" : undefined}
            onChange={(event) => {
              setPayerName(event.target.value);
              setSubmitError(null);
            }}
            onBlur={() =>
              setFieldError(
                "payerName",
                payerName.trim() ? undefined : "Enter the bank or payer name.",
              )
            }
          />
          {errors.payerName ? (
            <p id="interest-payerName-error" role="alert" className="text-sm text-danger">
              {errors.payerName}
            </p>
          ) : null}
        </div>
        <CurrencyField
          id="interest-interest"
          label="Taxable interest"
          value={interest}
          error={errors.interest}
          onChange={(value) => {
            setInterest(value);
            setSubmitError(null);
          }}
          onBlur={() =>
            setFieldError("interest", moneyError(interest, "taxable interest"))
          }
        />
        <CurrencyField
          id="interest-withholding"
          label="Federal income tax withheld"
          value={withholding}
          error={errors.withholding}
          helper="Enter Box 4, or 0 if no federal tax was withheld."
          onChange={(value) => {
            setWithholding(value);
            setSubmitError(null);
          }}
          onBlur={() =>
            setFieldError(
              "withholding",
              moneyError(withholding, "federal withholding, or enter 0"),
            )
          }
        />
      </div>
      {submitError ? (
        <p role="alert" className="text-sm leading-6 text-danger">
          {submitError}
        </p>
      ) : null}
      <FormActions
        isSaving={isSaving}
        saveLabel={entry ? "Save interest" : "Add interest"}
        onCancel={onCancel}
      />
    </form>
  );
}
