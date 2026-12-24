import { createReadStream } from "node:fs";
import { Readable } from "node:stream";
import { type NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth/middleware";
import { requireRole } from "@/lib/auth/rbac";
import { isSafeBackupFilename, resolveBackupArchiveForDownload } from "@/lib/backups/backup";
import { err } from "@/lib/api/response";
import { ErrorCodes } from "@/lib/api/errors";

// Admin-only authenticated download of a backup archive. Never public.
// Strict basename + resolved-path + symlink checks prevent traversal.
export async function GET(
  request: NextRequest,
  props: { params: Promise<{ filename: string }> },
) {
  const authResult = await requireAuth(request);
  if (authResult instanceof Response) return authResult;
  const roleCheck = requireRole(authResult, "admin");
  if (roleCheck) return roleCheck;

  const params = await props.params;
  if (!isSafeBackupFilename(params.filename)) {
    return err(ErrorCodes.VALIDATION_ERROR, "Invalid backup filename", 400);
  }

  const archive = await resolveBackupArchiveForDownload(params.filename);
  if (!archive) {
    return err(ErrorCodes.NOT_FOUND, "Backup not found", 404);
  }

  const nodeStream = createReadStream(archive.fullPath);
  const webStream = Readable.toWeb(nodeStream) as ReadableStream<Uint8Array>;

  return new NextResponse(webStream, {
    status: 200,
    headers: {
      "Content-Type": "application/gzip",
      "Content-Length": String(archive.sizeBytes),
      "Content-Disposition": `attachment; filename="${archive.filename}"`,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "no-store",
    },
  });
}
