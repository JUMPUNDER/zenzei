"use client";

import {
  ArrowRightIcon,
  CheckIcon,
  InfoIcon,
  WarningCircleIcon,
} from "@phosphor-icons/react";
import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";

import {
  ReturnCommandConflictError,
  type FilingStatus,
  type ReturnCommand,
  type ReturnWorkspace,
  type ScopeAnswers,
} from "../../domain/tax-return";
import { useReturnStore } from "../../stores/return-store-context";

type BasicsField =
  | "filingStatus"
  | "taxpayerName"
  | "spouseName"
  | keyof ScopeAnswers;

type BasicsErrors = Partial<Record<BasicsField, string>>;
type BooleanAnswer = boolean | null;

const inputClassName =
  "min-h-12 w-full rounded-[12px] border border-border-strong bg-surface px-4 text-base text-ink outline-none transition-colors placeholder:text-ink-tertiary hover:border-primary focus-visible:border-primary focus-visible:ring-4 focus-visible:ring-focus-ring aria-[invalid=true]:border-danger";

interface YesNoQuestionProps {
  name: keyof ScopeAnswers;
  legend: string;
  helper: string;
  value: BooleanAnswer;
  error?: string;
  unsupportedWhenYes?: string;
  onChange(value: boolean): void;
}

function YesNoQuestion({
  name,
  legend,
  helper,
  value,
  error,
  unsupportedWhenYes,
  onChange,
}: YesNoQuestionProps) {
  const helperId = `${name}-helper`;
  const errorId = `${name}-error`;

  return (
    <fieldset className="space-y-3">
      <legend className="text-base font-medium text-ink">{legend}</legend>
      <p id={helperId} className="max-w-[68ch] text-sm leading-6 text-ink-secondary">
        {helper}
      </p>
      <div className="grid grid-cols-2 gap-3 sm:max-w-xs">
        <label className="relative cursor-pointer">
          <input
            id={name}
            className="peer sr-only"
            type="radio"
            name={name}
            value="yes"
            checked={value === true}
            aria-describedby={`${helperId}${error ? ` ${errorId}` : ""}`}
            onChange={() => onChange(true)}
          />
          <span className="flex min-h-12 items-center justify-center gap-2 rounded-full border border-border-strong bg-surface px-4 font-semibold text-ink transition-colors hover:border-primary peer-checked:border-primary peer-checked:bg-primary-soft peer-checked:text-primary peer-focus-visible:ring-4 peer-focus-visible:ring-focus-ring">
            {value === true ? (
              <CheckIcon size={18} weight="bold" aria-hidden="true" />
            ) : (
              <span className="size-[18px]" aria-hidden="true" />
            )}
            Yes
          </span>
        </label>
        <label className="relative cursor-pointer">
          <input
            className="peer sr-only"
            type="radio"
            name={name}
            value="no"
            checked={value === false}
            aria-describedby={`${helperId}${error ? ` ${errorId}` : ""}`}
            onChange={() => onChange(false)}
          />
          <span className="flex min-h-12 items-center justify-center gap-2 rounded-full border border-border-strong bg-surface px-4 font-semibold text-ink transition-colors hover:border-primary peer-checked:border-primary peer-checked:bg-primary-soft peer-checked:text-primary peer-focus-visible:ring-4 peer-focus-visible:ring-focus-ring">
            {value === false ? (
              <CheckIcon size={18} weight="bold" aria-hidden="true" />
            ) : (
              <span className="size-[18px]" aria-hidden="true" />
            )}
            No
          </span>
        </label>
      </div>
      {error ? (
        <p id={errorId} role="alert" className="text-sm leading-6 text-danger">
          {error}
        </p>
      ) : null}
      {value === true && unsupportedWhenYes ? (
        <div
          role="status"
          className="flex max-w-[68ch] gap-3 rounded-[14px] bg-warning-soft p-4 text-sm leading-6 text-ink"
        >
          <WarningCircleIcon
            className="mt-0.5 shrink-0 text-warning"
            size={20}
            weight="regular"
            aria-hidden="true"
          />
          <p>{unsupportedWhenYes}</p>
        </div>
      ) : null}
    </fieldset>
  );
}

function requiredAnswerError(value: BooleanAnswer): string | undefined {
  return value === null ? "Choose Yes or No to continue." : undefined;
}

function BasicsStepForm({
  workspace,
  dispatch,
}: {
  workspace: ReturnWorkspace;
  dispatch(command: ReturnCommand): ReturnWorkspace;
}) {
  const router = useRouter();
  const taxReturn = workspace.return;
  const baseRevisionRef = useRef(workspace.return.revision);
  const [filingStatus, setFilingStatus] = useState<FilingStatus | null>(
    taxReturn.household.filingStatus,
  );
  const [taxpayerName, setTaxpayerName] = useState(
    taxReturn.household.taxpayerName,
  );
  const [spouseName, setSpouseName] = useState(
    taxReturn.household.spouseName ?? "",
  );
  const [scope, setScope] = useState<ScopeAnswers>({ ...taxReturn.scope });
  const [errors, setErrors] = useState<BasicsErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  function setFieldError(field: BasicsField, message: string | undefined) {
    setErrors((current) => ({ ...current, [field]: message }));
  }

  function validateName(field: "taxpayerName" | "spouseName") {
    const value = field === "taxpayerName" ? taxpayerName : spouseName;
    const message = value.trim()
      ? undefined
      : field === "taxpayerName"
        ? "Enter the taxpayer's name."
        : "Enter the spouse's name for a joint return.";
    setFieldError(field, message);
  }

  function validate(): BasicsErrors {
    const nextErrors: BasicsErrors = {};
    if (filingStatus === null) {
      nextErrors.filingStatus = "Choose a filing status.";
    }
    if (!taxpayerName.trim()) {
      nextErrors.taxpayerName = "Enter the taxpayer's name.";
    }
    if (filingStatus === "married_filing_jointly" && !spouseName.trim()) {
      nextErrors.spouseName = "Enter the spouse's name for a joint return.";
    }

    nextErrors.canBeClaimedAsDependent = requiredAnswerError(
      scope.canBeClaimedAsDependent,
    );
    nextErrors.taxpayerIs65OrOlderOrBlind = requiredAnswerError(
      scope.taxpayerIs65OrOlderOrBlind,
    );
    if (filingStatus === "married_filing_jointly") {
      nextErrors.spouseIs65OrOlderOrBlind = requiredAnswerError(
        scope.spouseIs65OrOlderOrBlind,
      );
    }
    nextErrors.hasUnsupportedTaxSituations = requiredAnswerError(
      scope.hasUnsupportedTaxSituations,
    );

    return Object.fromEntries(
      Object.entries(nextErrors).filter(([, message]) => message !== undefined),
    ) as BasicsErrors;
  }

  function focusFirstError(nextErrors: BasicsErrors) {
    const order: BasicsField[] = [
      "filingStatus",
      "taxpayerName",
      "spouseName",
      "canBeClaimedAsDependent",
      "taxpayerIs65OrOlderOrBlind",
      "spouseIs65OrOlderOrBlind",
      "hasUnsupportedTaxSituations",
    ];
    const first = order.find((field) => nextErrors[field]);
    if (first) {
      requestAnimationFrame(() => document.getElementById(first)?.focus());
    }
  }

  function updateScope(name: keyof ScopeAnswers, value: boolean) {
    setScope((current) => ({ ...current, [name]: value }));
    setFieldError(name, undefined);
    setSubmitError(null);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextErrors = validate();
    setErrors(nextErrors);
    setSubmitError(null);
    if (Object.keys(nextErrors).length > 0 || filingStatus === null) {
      focusFirstError(nextErrors);
      return;
    }

    setIsSaving(true);
    try {
      let nextWorkspace = dispatch({
        type: "set_filing_status",
        expectedRevision: baseRevisionRef.current,
        filingStatus,
      });
      nextWorkspace = dispatch({
        type: "set_basic_information",
        expectedRevision: nextWorkspace.return.revision,
        taxpayerName: taxpayerName.trim(),
        ...(filingStatus === "married_filing_jointly"
          ? { spouseName: spouseName.trim() }
          : {}),
      });
      dispatch({
        type: "set_scope_answers",
        expectedRevision: nextWorkspace.return.revision,
        answers: {
          canBeClaimedAsDependent: scope.canBeClaimedAsDependent,
          taxpayerIs65OrOlderOrBlind: scope.taxpayerIs65OrOlderOrBlind,
          spouseIs65OrOlderOrBlind:
            filingStatus === "married_filing_jointly"
              ? scope.spouseIs65OrOlderOrBlind
              : null,
          hasUnsupportedTaxSituations: scope.hasUnsupportedTaxSituations,
        },
      });
      router.push("/return/income");
    } catch (error) {
      setSubmitError(
        error instanceof ReturnCommandConflictError
          ? "Remove spouse-owned income on the Income step before changing the filing status to Single."
          : "Your return changed before these answers were saved. Review the fields and try again.",
      );
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <form
      className="mx-auto w-full max-w-3xl space-y-10"
      noValidate
      onSubmit={handleSubmit}
    >
      <header className="space-y-3">
        <h1 className="font-display text-balance text-[36px] font-extrabold leading-[1.05] tracking-[-0.03em] text-ink sm:text-[46px]">
          Tell us about this return
        </h1>
        <p className="max-w-[62ch] text-pretty text-base leading-7 text-ink-secondary sm:text-lg">
          These answers set the right 2025 standard deduction and keep the
          calculation inside the alpha&apos;s supported scope.
        </p>
      </header>

      <fieldset className="space-y-4">
        <legend className="font-display text-xl font-bold tracking-[-0.01em] text-ink">Filing status</legend>
        <p id="filing-status-helper" className="text-sm leading-6 text-ink-secondary">
          Zenzei currently supports only Single and Married Filing Jointly.
          Head of Household, Married Filing Separately, and Qualifying
          Surviving Spouse are outside this alpha.
        </p>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="relative cursor-pointer">
            <input
              id="filingStatus"
              className="peer sr-only"
              type="radio"
              name="filingStatus"
              value="single"
              checked={filingStatus === "single"}
              aria-describedby={`filing-status-helper${errors.filingStatus ? " filingStatus-error" : ""}`}
              onChange={() => {
                setFilingStatus("single");
                setFieldError("filingStatus", undefined);
                setSubmitError(null);
              }}
            />
            <span className="flex min-h-20 flex-col justify-center rounded-[18px] border-[1.5px] border-border-strong bg-surface px-5 py-4 transition-colors hover:border-primary peer-checked:border-primary peer-checked:bg-primary-soft peer-focus-visible:ring-4 peer-focus-visible:ring-focus-ring">
              <span className="flex items-center justify-between gap-3 font-semibold text-ink">
                <span>Single</span>
                {filingStatus === "single" ? (
                  <CheckIcon
                    className="text-primary"
                    size={20}
                    weight="bold"
                    aria-hidden="true"
                  />
                ) : null}
              </span>
              <span className="mt-1 text-sm leading-5 text-ink-secondary">
                One taxpayer on the return
              </span>
            </span>
          </label>
          <label className="relative cursor-pointer">
            <input
              className="peer sr-only"
              type="radio"
              name="filingStatus"
              value="married_filing_jointly"
              checked={filingStatus === "married_filing_jointly"}
              aria-describedby={`filing-status-helper${errors.filingStatus ? " filingStatus-error" : ""}`}
              onChange={() => {
                setFilingStatus("married_filing_jointly");
                setFieldError("filingStatus", undefined);
                setSubmitError(null);
              }}
            />
            <span className="flex min-h-20 flex-col justify-center rounded-[18px] border-[1.5px] border-border-strong bg-surface px-5 py-4 transition-colors hover:border-primary peer-checked:border-primary peer-checked:bg-primary-soft peer-focus-visible:ring-4 peer-focus-visible:ring-focus-ring">
              <span className="flex items-center justify-between gap-3 font-semibold text-ink">
                <span>Married Filing Jointly</span>
                {filingStatus === "married_filing_jointly" ? (
                  <CheckIcon
                    className="text-primary"
                    size={20}
                    weight="bold"
                    aria-hidden="true"
                  />
                ) : null}
              </span>
              <span className="mt-1 text-sm leading-5 text-ink-secondary">
                Both spouses on one federal return
              </span>
            </span>
          </label>
        </div>
        {errors.filingStatus ? (
          <p id="filingStatus-error" role="alert" className="text-sm text-danger">
            {errors.filingStatus}
          </p>
        ) : null}
      </fieldset>

      <section aria-labelledby="names-heading" className="space-y-5 border-t border-border pt-8">
        <div className="space-y-2">
          <h2 id="names-heading" className="font-display text-xl font-bold tracking-[-0.01em] text-ink">
            Names on the return
          </h2>
          <div className="flex max-w-[68ch] gap-2 text-sm leading-6 text-ink-secondary">
            <InfoIcon
              className="mt-0.5 shrink-0"
              size={18}
              weight="regular"
              aria-hidden="true"
            />
            <p>The alpha does not collect Social Security numbers or e-file.</p>
          </div>
        </div>
        <div className="grid gap-5 sm:grid-cols-2">
          <div className="space-y-2">
            <label htmlFor="taxpayerName" className="block text-sm font-medium text-ink">
              Taxpayer name
            </label>
            <input
              id="taxpayerName"
              className={inputClassName}
              value={taxpayerName}
              maxLength={120}
              autoComplete="section-taxpayer name"
              aria-invalid={errors.taxpayerName ? true : undefined}
              aria-describedby={errors.taxpayerName ? "taxpayerName-error" : undefined}
              onChange={(event) => {
                setTaxpayerName(event.target.value);
                setSubmitError(null);
              }}
              onBlur={() => validateName("taxpayerName")}
            />
            {errors.taxpayerName ? (
              <p id="taxpayerName-error" role="alert" className="text-sm text-danger">
                {errors.taxpayerName}
              </p>
            ) : null}
          </div>
          {filingStatus === "married_filing_jointly" ? (
            <div className="space-y-2">
              <label htmlFor="spouseName" className="block text-sm font-medium text-ink">
                Spouse name
              </label>
              <input
                id="spouseName"
                className={inputClassName}
                value={spouseName}
                maxLength={120}
                autoComplete="section-spouse name"
                aria-invalid={errors.spouseName ? true : undefined}
                aria-describedby={errors.spouseName ? "spouseName-error" : undefined}
                onChange={(event) => {
                  setSpouseName(event.target.value);
                  setSubmitError(null);
                }}
                onBlur={() => validateName("spouseName")}
              />
              {errors.spouseName ? (
                <p id="spouseName-error" role="alert" className="text-sm text-danger">
                  {errors.spouseName}
                </p>
              ) : null}
            </div>
          ) : null}
        </div>
      </section>

      <section aria-labelledby="scope-heading" className="space-y-8 border-t border-border pt-8">
        <div className="space-y-2">
          <h2 id="scope-heading" className="font-display text-xl font-bold tracking-[-0.01em] text-ink">
            A few scope checks
          </h2>
          <p className="max-w-[68ch] text-sm leading-6 text-ink-secondary">
            A Yes answer may mean this alpha cannot calculate the full return.
            We will tell you plainly when that happens.
          </p>
        </div>

        <YesNoQuestion
          name="canBeClaimedAsDependent"
          legend="Can someone else claim the taxpayer as a dependent?"
          helper="Dependent filers can have a different standard deduction."
          value={scope.canBeClaimedAsDependent}
          error={errors.canBeClaimedAsDependent}
          unsupportedWhenYes="The alpha does not calculate the dependent standard deduction. You can continue entering income, but review will remain blocked."
          onChange={(value) => updateScope("canBeClaimedAsDependent", value)}
        />
        <YesNoQuestion
          name="taxpayerIs65OrOlderOrBlind"
          legend="Was the taxpayer age 65 or older, or blind, at the end of 2025?"
          helper="This can add to the standard deduction."
          value={scope.taxpayerIs65OrOlderOrBlind}
          error={errors.taxpayerIs65OrOlderOrBlind}
          unsupportedWhenYes="The alpha does not calculate the additional standard deduction for age or blindness. You can continue, but review will remain blocked."
          onChange={(value) => updateScope("taxpayerIs65OrOlderOrBlind", value)}
        />
        {filingStatus === "married_filing_jointly" ? (
          <YesNoQuestion
            name="spouseIs65OrOlderOrBlind"
            legend="Was the spouse age 65 or older, or blind, at the end of 2025?"
            helper="This can add to the standard deduction on a joint return."
            value={scope.spouseIs65OrOlderOrBlind}
            error={errors.spouseIs65OrOlderOrBlind}
            unsupportedWhenYes="The alpha does not calculate the spouse's additional standard deduction for age or blindness. You can continue, but review will remain blocked."
            onChange={(value) => updateScope("spouseIs65OrOlderOrBlind", value)}
          />
        ) : null}
        <YesNoQuestion
          name="hasUnsupportedTaxSituations"
          legend="Does this return include any credits, special deductions, other income, or other taxes?"
          helper="Examples include dependents or credits you claim; a filing status other than Single or Married Filing Jointly; self-employment, stock sales, rental or other income; itemized deductions; qualified tips, qualified overtime, or car-loan interest; Additional Medicare Tax; Net Investment Income Tax; or state and other taxes."
          value={scope.hasUnsupportedTaxSituations}
          error={errors.hasUnsupportedTaxSituations}
          unsupportedWhenYes="This return includes something outside the alpha's supported scope. Zenzei cannot calculate the complete result yet."
          onChange={(value) => updateScope("hasUnsupportedTaxSituations", value)}
        />
      </section>

      <div className="flex flex-col gap-4 border-t border-border pt-8 sm:flex-row sm:items-center sm:justify-end">
        {submitError ? (
          <p role="alert" className="max-w-[52ch] text-sm leading-6 text-danger sm:mr-auto">
            {submitError}
          </p>
        ) : null}
        <button
          type="submit"
          className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-primary px-6 text-[15px] font-semibold text-on-primary shadow-[var(--shadow-primary-strong)] transition-colors hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-focus-ring active:translate-y-px disabled:cursor-not-allowed disabled:opacity-50 dark:shadow-none sm:w-auto"
          disabled={isSaving}
        >
          {isSaving ? "Saving" : "Continue to Income"}
          <ArrowRightIcon size={20} weight="regular" aria-hidden="true" />
        </button>
      </div>
    </form>
  );
}

export function BasicsStep() {
  const { workspace, hydrated, dispatch } = useReturnStore();

  if (!hydrated) {
    return (
      <div
        className="mx-auto w-full max-w-3xl space-y-4"
        aria-busy="true"
        aria-live="polite"
      >
        <h1 className="font-display text-balance text-[36px] font-extrabold leading-[1.05] tracking-[-0.03em] text-ink sm:text-[46px]">
          Tell us about this return
        </h1>
        <p className="text-base text-ink-secondary">Loading your saved answers.</p>
      </div>
    );
  }

  return (
    <BasicsStepForm
      key={workspace.return.id}
      workspace={workspace}
      dispatch={dispatch}
    />
  );
}
