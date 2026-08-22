import {
  ArrowUpRightIcon,
  CheckCircleIcon,
  FileTextIcon,
  SparkleIcon,
  UploadSimpleIcon,
} from "@phosphor-icons/react/ssr";
import Image from "next/image";

const previewSteps = ["Documents", "Basics", "Income", "Review", "Summary"];

export function ReturnPreview() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none relative w-full overflow-hidden rounded-[24px] bg-surface shadow-[var(--shadow-floating)] dark:shadow-none"
    >
      <div className="grid min-h-[558px] sm:grid-cols-[168px_minmax(0,1fr)]">
        <div className="relative hidden flex-col border-r border-border/70 bg-primary-soft px-4 py-5 sm:flex">
          <div className="flex items-center gap-2 font-display text-[15px] font-bold tracking-[-0.01em] text-ink">
            <Image
              src="/brand/zenzei-mark.png"
              alt=""
              width={26}
              height={26}
              className="size-6 object-contain"
            />
            Zenzei
          </div>
          <div className="mt-7 space-y-1.5">
            {previewSteps.map((step, index) => (
              <div
                key={step}
                className={`flex min-h-10 items-center gap-2 rounded-full px-3 text-xs font-semibold ${
                  index === 0
                    ? "bg-surface text-ink shadow-[var(--shadow-selected)]"
                    : "text-ink-secondary"
                }`}
              >
                <span
                  className={`flex size-5 items-center justify-center rounded-full text-[10px] tabular-nums ${
                    index === 0
                      ? "bg-primary text-on-primary"
                      : "border border-border-strong bg-surface text-ink-tertiary"
                  }`}
                >
                  {index + 1}
                </span>
                {step}
              </div>
            ))}
          </div>
          <p className="mt-auto pt-6 text-[11px] font-medium text-ink-secondary">
            Saved on this device
          </p>
        </div>

        <div className="min-w-0 p-5 sm:p-6">
          <div className="flex items-start justify-between gap-5">
            <div>
              <p className="text-xs font-semibold text-primary">Step 1 of 5</p>
              <h2 className="mt-1.5 font-display text-[26px] font-bold tracking-[-0.02em] text-ink">
                Documents
              </h2>
              <p className="mt-1 text-xs leading-5 text-ink-secondary">
                Add a source and review what Zenzei finds.
              </p>
            </div>
            <span className="hidden min-h-10 items-center gap-2 rounded-full bg-primary px-4 text-xs font-semibold text-on-primary min-[520px]:inline-flex">
              <UploadSimpleIcon size={15} weight="bold" />
              Upload
            </span>
          </div>

          <div className="mt-6 rounded-[14px] border border-border/80 bg-background p-4">
            <div className="flex items-center gap-3">
              <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-highlight-soft text-highlight">
                <FileTextIcon size={21} weight="fill" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-ink">
                  2025-W2.txt
                </p>
                <p className="mt-0.5 text-[11px] text-ink-tertiary">
                  Harbor &amp; Pine LLC
                </p>
              </div>
              <span className="inline-flex items-center gap-1 rounded-full bg-success-soft px-2.5 py-1 text-[11px] font-semibold text-success">
                <CheckCircleIcon size={14} weight="fill" />
                Read
              </span>
            </div>
          </div>

          <section className="mt-5 overflow-hidden rounded-[18px] border border-border/70 bg-background">
            <div className="flex items-start justify-between gap-4 p-4 pb-3 sm:p-5 sm:pb-3">
              <div>
                <p className="inline-flex items-center gap-1.5 rounded-full bg-warning-soft px-2.5 py-1 text-[11px] font-semibold text-warning">
                  <SparkleIcon size={12} weight="fill" />
                  Suggested from 2025-W2.txt
                </p>
                <h3 className="mt-2.5 font-display text-lg font-bold tracking-[-0.01em] text-ink">
                  Add these W-2 values
                </h3>
              </div>
              <span className="money rounded-full bg-primary-soft px-2.5 py-1 text-xs font-bold text-primary">
                98%
              </span>
            </div>
            <div className="mx-4 divide-y divide-border/70 border-y border-border/70 sm:mx-5">
              <div className="flex items-center justify-between gap-4 py-3 text-sm">
                <span className="text-ink-secondary">Box 1 wages</span>
                <strong className="money font-semibold text-ink">$65,430.00</strong>
              </div>
              <div className="flex items-center justify-between gap-4 py-3 text-sm">
                <span className="text-ink-secondary">Box 2 withholding</span>
                <strong className="money font-semibold text-ink">$7,892.00</strong>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2 p-4 sm:p-5">
              <span className="inline-flex min-h-9 items-center rounded-full px-3 text-xs font-semibold text-ink-secondary">
                Reject
              </span>
              <span className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-primary px-4 text-xs font-semibold text-on-primary">
                Accept values
                <ArrowUpRightIcon size={13} weight="bold" />
              </span>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
