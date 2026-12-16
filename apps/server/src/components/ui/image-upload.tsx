"use client";

import * as React from "react";
import { ImagePlus, Loader2, RefreshCw, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

// Match the server's limits (api/profile/avatar and api/recipes/[id]/image): 5 MB, JPEG, PNG or WebP.
export const IMAGE_UPLOAD_MAX_BYTES = 5 * 1024 * 1024;
export const IMAGE_UPLOAD_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;

export type ImageUploadStatus = "idle" | "uploading" | "error";

export interface ImageUploadProps {
  /** URL of the current image, or null for none. */
  value: string | null;
  /** Called with a file that passed the type and size checks. */
  onSelect: (file: File) => void;
  onRemove: () => void;
  status?: ImageUploadStatus;
  /** 0 to 100 while status is "uploading". Omit for an indeterminate bar. */
  progress?: number;
  /** A failure from the server (shown when status is "error"). Local type and size errors take over until the next pick. */
  error?: string | null;
  /** "round" for avatars, "wide" for recipe photos. */
  shape?: "round" | "wide";
  label?: string;
  alt?: string;
  maxBytes?: number;
  disabled?: boolean;
  className?: string;
}

function formatMb(bytes: number) {
  return `${Math.round((bytes / (1024 * 1024)) * 10) / 10} MB`;
}

/** Why a file can't be used, or null if it's fine. */
export function validateImageFile(file: { type: string; size: number }, maxBytes = IMAGE_UPLOAD_MAX_BYTES): string | null {
  if (!(IMAGE_UPLOAD_TYPES as readonly string[]).includes(file.type)) {
    return "That file isn't a photo we can use. Choose a JPEG, PNG or WebP image.";
  }
  if (file.size > maxBytes) {
    return `That photo is ${formatMb(file.size)}. The limit is ${formatMb(maxBytes)}, so choose a smaller one.`;
  }
  return null;
}

/**
 * Presentational photo picker: a drop zone that is also a button, a preview with replace and remove, an
 * uploading bar and an error line. It validates type and size before calling onSelect, but never talks
 * to the API: the caller uploads and reports back through status, progress and error.
 */
function ImageUpload({
  value,
  onSelect,
  onRemove,
  status = "idle",
  progress,
  error,
  shape = "wide",
  label = "Photo",
  alt = "",
  maxBytes = IMAGE_UPLOAD_MAX_BYTES,
  disabled,
  className,
}: ImageUploadProps) {
  const inputRef = React.useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = React.useState(false);
  const [localError, setLocalError] = React.useState<string | null>(null);
  const uploading = status === "uploading";
  const message = localError ?? (status === "error" ? (error ?? "The upload didn't finish. Try again.") : null);
  const errorId = React.useId();
  const busy = disabled || uploading;

  function take(file: File | undefined) {
    if (!file) return;
    const problem = validateImageFile(file, maxBytes);
    setLocalError(problem);
    if (!problem) onSelect(file);
  }

  const frame = cn(
    "relative flex items-center justify-center overflow-hidden border bg-secondary",
    shape === "round" ? "h-32 w-32 rounded-full" : "aspect-[4/3] w-full max-w-sm rounded-lg",
  );

  return (
    <div className={cn("space-y-3", className)}>
      <input
        ref={inputRef}
        type="file"
        accept={IMAGE_UPLOAD_TYPES.join(",")}
        className="sr-only"
        tabIndex={-1}
        aria-hidden
        onChange={(e) => {
          take(e.target.files?.[0]);
          e.target.value = "";
        }}
      />

      {value ? (
        <div className={frame}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={value} alt={alt} className="h-full w-full object-cover" />
          {uploading && (
            <div className="absolute inset-0 flex flex-col items-center justify-end gap-2 bg-background/70 p-3">
              <UploadBar progress={progress} label={label} />
            </div>
          )}
        </div>
      ) : (
        <button
          type="button"
          disabled={busy}
          onClick={() => inputRef.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            if (!busy) setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            if (!busy) take(e.dataTransfer.files?.[0]);
          }}
          aria-describedby={message ? errorId : undefined}
          className={cn(
            frame,
            "min-h-14 flex-col gap-2 border-dashed px-4 text-center text-sm text-muted-foreground transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:cursor-not-allowed disabled:opacity-50",
            dragging && "border-primary bg-accent text-foreground",
            message && "border-destructive",
          )}
        >
          {uploading ? (
            <div className="w-full max-w-48">
              <UploadBar progress={progress} label={label} />
            </div>
          ) : (
            <>
              <ImagePlus className="h-6 w-6" aria-hidden />
              <span className="text-foreground">{dragging ? "Drop to add" : `Add ${label.toLowerCase()}`}</span>
              {shape === "wide" && <span className="text-xs">Drag one here or tap to choose. JPEG, PNG or WebP, up to {formatMb(maxBytes)}.</span>}
            </>
          )}
        </button>
      )}

      {value && (
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={busy}
            aria-describedby={message ? errorId : undefined}
            onClick={() => inputRef.current?.click()}>
            <RefreshCw aria-hidden />
            Replace
          </Button>
          <Button type="button" variant="ghost" size="sm" disabled={busy} onClick={onRemove}>
            <Trash2 aria-hidden />
            Remove
          </Button>
        </div>
      )}

      {message && (
        <p id={errorId} role="alert" className="text-sm text-destructive">
          {message}
        </p>
      )}
    </div>
  );
}

function UploadBar({ progress, label }: { progress?: number; label: string }) {
  const known = typeof progress === "number";
  return (
    <div className="w-full space-y-1">
      <div
        role="progressbar"
        aria-label={`Uploading ${label.toLowerCase()}`}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={known ? Math.round(progress) : undefined}
        className="h-2 w-full overflow-hidden rounded-full bg-border"
      >
        <div
          className={cn("h-full rounded-full bg-primary transition-[width]", !known && "w-1/3 animate-pulse")}
          style={known ? { width: `${Math.min(100, Math.max(0, progress))}%` } : undefined}
        />
      </div>
      <p className="flex items-center justify-center gap-1 text-xs text-muted-foreground">
        <Loader2 className="h-3 w-3 animate-spin" aria-hidden />
        {known ? `Uploading ${Math.round(progress)}%` : "Uploading"}
      </p>
    </div>
  );
}

export { ImageUpload };
