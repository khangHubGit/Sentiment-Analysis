import Image from "next/image";
import Link from "next/link";

export function Logo({ href = "/", compact = false }: { href?: string; compact?: boolean }) {
  return (
    <Link href={href} className="inline-flex min-w-0 items-center gap-2.5" aria-label="Sentiment Analysis Platform">
      <Image src="/portrait-icon.png" alt="" width={26} height={26} className="shrink-0 rounded-full" />
      <span className={`whitespace-nowrap font-editorial font-semibold text-ink ${compact ? "text-[0.94rem]" : "text-[1.02rem]"}`}>
        Sentiment Analysis<span className={compact ? "" : "hidden sm:inline"}> Platform</span>
      </span>
    </Link>
  );
}
