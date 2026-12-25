import { type NextRequest, NextResponse } from "next/server";
import { detectImageMimeType, readUploadedMemberAvatar } from "@/lib/images/uploads";

// Publicly readable, like profile avatars — household member photos aren't
// sensitive data, and mobile's <Image>/web's <img> can't attach the app's auth
// cookie/header to a plain image request anyway.
export async function GET(_request: NextRequest, props: { params: Promise<{ filename: string }> }) {
  const params = await props.params;
  const data = readUploadedMemberAvatar(params.filename);
  if (!data) return new NextResponse("Not found", { status: 404 });

  const contentType = detectImageMimeType(data);
  if (!contentType) return new NextResponse("Not found", { status: 404 });

  return new NextResponse(new Uint8Array(data), {
    headers: {
      "Content-Type": contentType,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "public, max-age=31536000, immutable",
    },
  });
}
