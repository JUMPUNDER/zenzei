import Image from "next/image";
import Link from "next/link";

export function Brand({
  withMark = false,
  tone = "ink",
}: {
  withMark?: boolean;
  tone?: "ink" | "primary";
}) {
  return (
    <Link
      href="/"
      className={`inline-flex min-h-11 items-center gap-2.5 rounded-full outline-none focus-visible:ring-4 focus-visible:ring-focus-ring ${
        tone === "primary" ? "text-primary" : "text-ink"
      }`}
      aria-label="Zenzei home"
    >
      {withMark ? (
        <span className="flex size-8 items-center justify-center rounded-full bg-primary-soft">
          <Image
            src="/brand/zenzei-mark.png"
            alt=""
            width={24}
            height={24}
            className="size-6 object-contain"
          />
        </span>
      ) : null}
      <span className="font-display text-[22px] font-bold tracking-[-0.02em]">
        Zenzei
      </span>
    </Link>
  );
}
