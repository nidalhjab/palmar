import Link from "next/link";
import { cn } from "@/lib/cn";

/**
 * The PALMAR wordmark: heavy rounded geometric capitals, as printed on the
 * brand's posts and packaging. Rendered as live text so it stays crisp and themable.
 */
export function Logo({ href, className }: { href: string; className?: string }) {
  return (
    <Link
      href={href}
      className={cn("font-wordmark text-[1.45rem] leading-none font-extrabold tracking-[0.04em] text-brand uppercase transition-opacity hover:opacity-80", className)}
      aria-label="Palmar"
    >
      <span dir="ltr">Palmar</span>
    </Link>
  );
}
