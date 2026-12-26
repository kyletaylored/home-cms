import { useMemo } from "react";
import { encodeQr } from "@/lib/qr";

/** Light modules around the code. Scanners need four to find its edges. */
const QUIET = 4;

/**
 * A QR code to scan with a phone or tablet camera. It is drawn here, so the text never goes to another service. Always
 * dark on white, whatever the theme, because many cameras can't read an inverted code. Shows nothing if the text is too
 * long for a code, so give the same information as text beside it.
 */
export function QrCode({ text, label, className }: { text: string; label: string; className?: string }) {
  const modules = useMemo(() => encodeQr(text), [text]);
  if (!modules) return null;
  const size = modules.length + QUIET * 2;
  const path = modules
    .flatMap((row, y) => row.map((dark, x) => (dark ? `M${x + QUIET} ${y + QUIET}h1v1h-1z` : "")))
    .join("");
  return (
    <svg viewBox={`0 0 ${size} ${size}`} role="img" aria-label={label} shapeRendering="crispEdges" className={className}>
      <rect width={size} height={size} fill="white" />
      <path d={path} fill="black" />
    </svg>
  );
}
