"use client";

import { useEffect, useRef, useState } from "react";
import { Link2 } from "lucide-react";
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
  onImport: (draft: ImportedRecipeDraft) => void;
}

export function ImportUrlDialog({ onImport }: ImportUrlDialogProps) {
  const [open, setOpen] = useState(false);
  const [url, setUrl] = useState("");
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  function abortInFlight() {
    abortRef.current?.abort();
    abortRef.current = null;
  }

  useEffect(() => () => abortInFlight(), []);

  function resetErrors() {
    setFieldError(null);
    setServerError(null);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    resetErrors();

    const trimmed = url.trim();
    if (!trimmed) {
      setFieldError("Paste a recipe web address");
      return;
    }

    let parsed: URL;
    try {
      parsed = new URL(trimmed);
    } catch {
      setFieldError("Enter a full address starting with https:// or http://");
      return;
    }

    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      setFieldError("Only http and https addresses are supported");
      return;
    }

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
        setServerError(json?.error?.message ?? "Could not import a recipe from that address");
        return;
      }
      onImport(json.data.recipe as ImportedRecipeDraft);
      setUrl("");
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
                }}
                disabled={loading}
                autoFocus
              />
            )}
          </Field>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={loading}>
              Cancel
            </Button>
            <Button type="submit" loading={loading}>
              Import recipe
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
