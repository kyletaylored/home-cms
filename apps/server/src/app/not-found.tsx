import Link from "next/link";
import { Button } from "@/components/ui/button";
import { ErrorPanel } from "@/components/error-panel";

export default function NotFound() {
  return (
    <ErrorPanel
      fullScreen
      title="Page not found"
      description="The page you're looking for doesn't exist, or may have moved."
      actions={
        <Button asChild>
          <Link href="/">Back to Home CMS</Link>
        </Button>
      }
    />
  );
}
