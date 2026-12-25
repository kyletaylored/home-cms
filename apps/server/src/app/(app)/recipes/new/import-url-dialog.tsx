"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Link2, Sparkles } from "lucide-react";
import type { ImportedRecipeDraft } from "@home-cms/shared";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";

interface ImportUrlDialogProps {
  hasAiProvider: boolean;
  onImport: (draft: ImportedRecipeDraft, extractionMethod: "json-ld" | "ai") => void;
}

const NO_JSON_LD_MESSAGE = "No recipe data was found on that page";

export function ImportUrlDialog({ hasAiProvider, onImport }: ImportUrlDialogProps) {
  const [open, setOpen] = useState(false);
  const [url, setUrl] = useState("");
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const [noStructuredData, setNoStructuredData] = useState(false);
  const [loading, setLoading] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  function abortInFlight() {
    abortRef.current?.abort();
    abortRef.current = null;
  }

  useEffect(() => () => abortInFlight(), []);

  function resetErrors() {
    setFieldError(null);
    setServerError(null);
    setNoStructuredData(false);
  }

  function validateUrl(raw: string): string | null {
    const trimmed = raw.trim();
    if (!trimmed) {
      setFieldError("Paste a recipe web address");
      return null;
    }

    let parsed: URL;
    try {
      parsed = new URL(trimmed);
    } catch {
      setFieldError("Enter a full address starting with https:// or http://");
      return null;
    }

    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      setFieldError("Only http and https addresses are supported");
      return null;
    }

    return trimmed;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    resetErrors();

    const trimmed = validateUrl(url);
    if (!trimmed) return;

    abortInFlight();
    const controller = new AbortController();
    abortRef.current = controller;

    setLoading(true);
    try {
      const res = await fetch("/api/recipes/import-url", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: trimmed }),
        signal: controller.signal,
      });
      const json = await res.json().catch(() => null);
      if (controller.signal.aborted) return;

      if (!res.ok || !json?.data?.recipe) {
        const message: string = json?.error?.message ?? "Could not import a recipe from that address";
        if (
          res.status === 422 &&
          json?.error?.code === "RECIPE_IMPORT_FAILED" &&
          message === NO_JSON_LD_MESSAGE
        ) {
          setNoStructuredData(true);
          return;
        }
        setServerError(message);
        return;
      }

      onImport(json.data.recipe as ImportedRecipeDraft, "json-ld");
      setUrl("");
      setNoStructuredData(false);
      setOpen(false);
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      setServerError("Could not reach the server. Try again");
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null;
      }
      setLoading(false);
    }
  }

  async function handleAiExtract() {
    setFieldError(null);
    setServerError(null);

    const trimmed = validateUrl(url);
    if (!trimmed) return;

    abortInFlight();
    const controller = new AbortController();
    abortRef.current = controller;

    setAiLoading(true);
    try {
      const res = await fetch("/api/recipes/import-url/ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: trimmed }),
        signal: controller.signal,
      });
      const json = await res.json().catch(() => null);
      if (controller.signal.aborted) return;

      if (!res.ok || !json?.data?.recipe) {
        setServerError(json?.error?.message ?? "Could not read a recipe from that page");
        setNoStructuredData(false);
        return;
      }

      const method = json.data.extractionMethod === "json-ld" ? "json-ld" : "ai";
      onImport(json.data.recipe as ImportedRecipeDraft, method);
      setUrl("");
      setNoStructuredData(false);
      setOpen(false);
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      setServerError("Could not reach the server. Try again");
      setNoStructuredData(false);
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null;
      }
      setAiLoading(false);
    }
  }

  const busy = loading || aiLoading;

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) {
          abortInFlight();
          resetErrors();
        }
        setOpen(next);
      }}
    >
      <DialogTrigger asChild>
        <Button type="button" variant="outline">
          <Link2 aria-hidden />
          Import from URL
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Import from URL</DialogTitle>
          <DialogDescription>
            Paste a link to a recipe page to fill in this form for review before saving
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          {serverError && (
            <Alert variant="error" title="Import failed">
              {serverError}
            </Alert>
          )}

          {noStructuredData && hasAiProvider && (
            <Alert variant="info" title="No recipe data found on that page">
              <p className="mb-3">
                This page does not include structured recipe data. You can ask your configured AI provider to
                read the page text instead. Only the text from that page is sent (no household details), and
                usage may cost money with your provider.
              </p>
              <Button
                type="button"
                variant="outline"
                className="min-h-(--touch-target)"
                onClick={handleAiExtract}
                loading={aiLoading}
                disabled={loading}
              >
                <Sparkles aria-hidden />
                Read this page with AI
              </Button>
            </Alert>
          )}

          {noStructuredData && !hasAiProvider && (
            <Alert variant="info" title="No recipe data found on that page">
              <p>
                This page does not include structured recipe data. To let AI read pages like this, add an AI
                API key in{" "}
                <Link
                  href="/settings"
                  className="underline underline-offset-4"
                  onClick={() => setOpen(false)}
                >
                  Settings
                </Link>
                , or paste the recipe using a connected assistant.
              </p>
            </Alert>
          )}

          <Field
            label="Recipe web address"
            required
            helper="Reads structured recipe data from public web pages. Photos are not downloaded"
            error={fieldError ?? undefined}
          >
            {(control) => (
              <Input
                {...control}
                type="url"
                placeholder="https://example.com/recipes/pasta"
                value={url}
                onChange={(e) => {
                  setUrl(e.target.value);
                  if (fieldError) setFieldError(null);
                  if (serverError) setServerError(null);
                  if (noStructuredData) setNoStructuredData(false);
                }}
                disabled={busy}
                autoFocus
              />
            )}
          </Field>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={busy}>
              Cancel
            </Button>
            <Button type="submit" loading={loading} disabled={aiLoading}>
              Import recipe
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
