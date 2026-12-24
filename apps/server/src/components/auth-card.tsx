import { Leaf } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * The centred card every signed-out screen sits in: sign in, forgot and reset password, and the
 * first-run setup. A leaf mark, a sentence-case title, an optional line of context, then the form.
 * Use `width="md"` for the longer setup form and `"lg"` for its starter packs. See DESIGN.md.
 */
export function AuthCard({
  title,
  description,
  width = "sm",
  fullScreen = true,
  children,
}: {
  title: React.ReactNode;
  description?: React.ReactNode;
  width?: "sm" | "md" | "lg";
  /** Fill the viewport and centre the card. Turn off to show the card inside another surface. */
  fullScreen?: boolean;
  children: React.ReactNode;
}) {
  return (
    <main className={cn("flex items-center justify-center bg-secondary px-4", fullScreen && "min-h-screen")}>
      <div className={cn("w-full rounded-xl border bg-card p-8", width === "lg" && "p-5 sm:p-8", { sm: "max-w-sm", md: "max-w-md", lg: "my-8 max-w-2xl" }[width])}>
        <div
          className="mb-4 flex h-10 w-10 items-center justify-center rounded-md bg-primary text-primary-foreground"
          aria-hidden
        >
          <Leaf className="h-5 w-5" strokeWidth={1.75} />
        </div>
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        {description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}
        <div className="mt-6">{children}</div>
      </div>
    </main>
  );
}
