import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";

/**
 * One group of related settings: a card with a title, an optional line of context, then the
 * controls. `tone="danger"` is for irreversible actions only (reset, delete) and puts them last on
 * the page. See DESIGN.md.
 */
export function SettingsSection({
  title,
  description,
  tone = "default",
  children,
  className,
}: {
  title: React.ReactNode;
  description?: React.ReactNode;
  tone?: "default" | "danger";
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <Card className={cn(tone === "danger" && "border-destructive/50", className)}>
      <CardHeader>
        <CardTitle className={cn("text-base", tone === "danger" && "text-destructive")}>{title}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {description && <p className="text-sm text-muted-foreground">{description}</p>}
        {children}
      </CardContent>
    </Card>
  );
}
