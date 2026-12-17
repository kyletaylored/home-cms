"use client";

import { useEffect, useRef, useState } from "react";
import { Image as ImageIcon, ImageOff } from "lucide-react";
import { cn } from "@/lib/utils";

const FRAME = {
  // One crop rule everywhere: the frame has a fixed height and the full width of its container, the photo
  // fills it with object-cover and keeps its centre, so a portrait photo loses its top and bottom, not its middle.
  card: "h-32",
  hero: "h-64 md:h-80",
} as const;

/**
 * A recipe's photo in a fixed frame. With no photo it keeps the frame and says so, so every card has the
 * same shape and a photo added later drops straight in. If the file fails to load it falls back to the
 * same frame with a different message.
 */
export function RecipePhoto({
  src,
  alt,
  variant = "card",
  className,
}: {
  src: string | null | undefined;
  alt: string;
  variant?: keyof typeof FRAME;
  className?: string;
}) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const failed = !!src && failedSrc === src;
  const imgRef = useRef<HTMLImageElement>(null);

  // A server-rendered <img> can fail before React attaches onError, so check once after mount too.
  useEffect(() => {
    const img = imgRef.current;
    if (src && img && img.complete && img.naturalWidth === 0) setFailedSrc(src);
  }, [src]);

  if (src && !failed) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- external Pexels URLs or locally-uploaded files, not optimizable Next assets
      <img
        ref={imgRef}
        src={src}
        alt={alt}
        onError={() => setFailedSrc(src)}
        className={cn(FRAME[variant], "w-full object-cover", className)}
      />
    );
  }

  const Icon = failed ? ImageOff : ImageIcon;
  return (
    <div
      className={cn(
        FRAME[variant],
        "flex w-full flex-col items-center justify-center gap-1 bg-secondary text-muted-foreground",
        className,
      )}
    >
      <Icon className="h-5 w-5" strokeWidth={1.5} aria-hidden />
      <span className="text-xs">{failed ? "Photo did not load" : "No photo yet"}</span>
    </div>
  );
}
