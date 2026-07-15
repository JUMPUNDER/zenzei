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
      className={`inline-flex min-h-11 items-center gap-2 rounded-lg text-xl font-semibold tracking-[-0.025em] outline-none focus-visible:ring-4 focus-visible:ring-focus-ring ${
        tone === "primary" ? "text-primary" : "text-ink"
      }`}
      aria-label="Zenzei home"
    >
      {withMark ? (
        <Image
          src="/brand/zenzei-mark.png"
          alt=""
          width={28}
          height={28}
          className="h-7 w-7 object-contain"
        />
      ) : null}
      <span>Zenzei</span>
    </Link>
  );
}
