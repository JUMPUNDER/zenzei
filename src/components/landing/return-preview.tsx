import {
  CheckCircleIcon,
  FileTextIcon,
  UploadSimpleIcon,
} from "@phosphor-icons/react/ssr";
import Image from "next/image";

const previewSteps = ["Documents", "Basics", "Income", "Review", "Summary"];

export function ReturnPreview() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none relative w-full overflow-hidden rounded-[14px] border border-border bg-background/96 shadow-[0_4px_8px_oklch(0.18_0.025_255/0.06)] backdrop-blur-[2px]"
    >
      <div className="grid min-h-[558px] sm:grid-cols-[156px_minmax(0,1fr)]">
        <div className="relative hidden border-r border-border px-4 py-5 sm:block">
          <div className="flex items-center gap-2 font-semibold text-ink">
            <Image
              src="/brand/zenzei-mark.png"
              alt=""
              width={24}
              height={24}
              className="h-6 w-6 object-contain"
            />
            Zenzei
          </div>
          <div className="mt-8 space-y-2">
            {previewSteps.map((step, index) => (
              <div
                key={step}
                className={`flex min-h-10 items-center gap-2 rounded-[9px] px-2 text-xs font-medium ${
                  index === 0
                    ? "bg-primary-soft text-primary"
                    : "text-ink-secondary"
                }`}
              >
                <span
                  className={`flex h-5 w-5 items-center justify-center rounded-[6px] border text-[10px] tabular-nums ${
                    index === 0
                      ? "border-primary bg-primary text-on-primary"
                      : "border-border-strong text-ink-tertiary"
                  }`}
                >
                  {index + 1}
                </span>
                {step}
              </div>
            ))}
          </div>
          <p className="absolute bottom-5 text-[11px] text-ink-tertiary">
            Saved on this device
          </p>
        </div>

        <div className="min-w-0 p-5 sm:p-6">
          <div className="flex items-start justify-between gap-5">
            <div>
              <p className="text-[11px] font-medium tracking-wide text-primary uppercase">
                Step 1 of 5
              </p>
              <h2 className="mt-1 text-2xl font-semibold tracking-[-0.025em] text-ink">
                Documents
              </h2>
              <p className="mt-1 text-xs leading-5 text-ink-secondary">
                Add a source and review what Zenzei finds.
              </p>
            </div>
            <div className="hidden min-h-10 items-center gap-2 rounded-full border border-border-strong px-4 text-xs font-medium text-primary min-[520px]:flex">
              <UploadSimpleIcon size={16} />
              Upload
            </div>
          </div>

          <div className="mt-6 border-y border-border">
            <div className="flex items-center gap-3 py-4">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] bg-primary-soft text-primary">
                <FileTextIcon size={21} />
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-ink">2025-W2.txt</p>
                <p className="mt-0.5 text-[11px] text-ink-tertiary">
                  Harbor &amp; Pine LLC
                </p>
              </div>
              <div className="flex items-center gap-1.5 text-xs font-medium text-success">
                <CheckCircleIcon size={17} />
                Read
              </div>
            </div>
          </div>

          <section className="mt-6 rounded-[14px] border border-border bg-surface p-4 sm:p-5">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-[11px] font-medium tracking-wide text-primary uppercase">
                  Suggested from 2025-W2.txt
                </p>
                <h3 className="mt-2 text-base font-semibold text-ink">
                  Add these W-2 values
                </h3>
              </div>
              <span className="money text-xs text-ink-secondary">98%</span>
            </div>
            <div className="mt-4 divide-y divide-border border-y border-border">
              <div className="flex items-center justify-between gap-4 py-3 text-xs">
                <span className="text-ink-secondary">Box 1 wages</span>
                <strong className="money font-medium text-ink">$65,430.00</strong>
              </div>
              <div className="flex items-center justify-between gap-4 py-3 text-xs">
                <span className="text-ink-secondary">Box 2 withholding</span>
                <strong className="money font-medium text-ink">$7,892.00</strong>
              </div>
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <span className="inline-flex min-h-9 items-center rounded-full px-3 text-xs font-medium text-ink-secondary">
                Reject
              </span>
              <span className="inline-flex min-h-9 items-center rounded-full bg-primary px-4 text-xs font-medium text-on-primary">
                Accept values
              </span>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
