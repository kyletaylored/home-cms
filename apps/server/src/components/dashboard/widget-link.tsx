import Link from "next/link";
import { cn } from "@/lib/utils";

/** The link at the foot of a dashboard widget to the page behind it ("Open calendar"). */
export function WidgetLink({ href, className, children }: { href: string; className?: string; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      className={cn(
        "inline-flex min-h-(--touch-target) items-center rounded-sm text-sm font-semibold text-primary-text underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        className,
      )}
    >
      {children}
    </Link>
  );
}
