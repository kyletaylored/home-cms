import { describe, it, expect, afterEach } from "vitest";
import { randomUUID } from "node:crypto";
import { mkdirSync, writeFileSync, existsSync, unlinkSync } from "node:fs";
import { join } from "node:path";
import { NextRequest } from "next/server";
import { AVATAR_UPLOADS_DIR, MEMBER_AVATAR_UPLOADS_DIR, UPLOADS_DIR } from "@/lib/images/uploads";
import { GET as getAvatar } from "./avatars/[filename]/route";
import { GET as getMemberAvatar } from "./members/[filename]/route";
import { GET as getRecipe } from "./recipes/[filename]/route";

const JPEG_BYTES = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46]);
const PNG_BYTES = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00]);
const WEBP_BYTES = Buffer.from("RIFF\x24\x00\x00\x00WEBPVP8 ", "latin1");

const createdFiles: string[] = [];

function writeFixture(dir: string, filename: string, content: Buffer) {
  mkdirSync(dir, { recursive: true });
  const filePath = join(dir, filename);
  writeFileSync(filePath, content);
  createdFiles.push(filePath);
}

afterEach(() => {
  while (createdFiles.length > 0) {
    const filePath = createdFiles.pop();
    if (filePath && existsSync(filePath)) unlinkSync(filePath);
  }
});

describe.each([
  { name: "avatars", dir: AVATAR_UPLOADS_DIR, handler: getAvatar },
  { name: "members", dir: MEMBER_AVATAR_UPLOADS_DIR, handler: getMemberAvatar },
  { name: "recipes", dir: UPLOADS_DIR, handler: getRecipe },
])("GET /api/uploads/$name/[filename]", ({ name, dir, handler }) => {
  it("derives Content-Type from real bytes and sets nosniff", async () => {
    const cases: Array<[string, Buffer, string]> = [
      [`${randomUUID()}.png`, JPEG_BYTES, "image/jpeg"],
      [`${randomUUID()}.jpg`, PNG_BYTES, "image/png"],
      [`${randomUUID()}.bin`, WEBP_BYTES, "image/webp"],
    ];

    for (const [filename, bytes, expectedType] of cases) {
      writeFixture(dir, filename, bytes);
      const res = await handler(new NextRequest(`http://localhost/api/uploads/${name}/${filename}`), {
        params: Promise.resolve({ filename }),
      });
      expect(res.status).toBe(200);
      expect(res.headers.get("Content-Type")).toBe(expectedType);
      expect(res.headers.get("X-Content-Type-Options")).toBe("nosniff");
      expect(Buffer.from(await res.arrayBuffer())).toEqual(bytes);
    }
  });

  it("returns 404 for non-image files even with an image extension", async () => {
    const filename = `${randomUUID()}.png`;
    writeFixture(dir, filename, Buffer.from("<html><script>alert(1)</script></html>"));

    const res = await handler(new NextRequest(`http://localhost/api/uploads/${name}/${filename}`), {
      params: Promise.resolve({ filename }),
    });
    expect(res.status).toBe(404);
  });

  it("returns 404 for missing files and path traversal", async () => {
    const missing = await handler(new NextRequest(`http://localhost/api/uploads/${name}/missing.png`), {
      params: Promise.resolve({ filename: "missing.png" }),
    });
    expect(missing.status).toBe(404);

    const traversal = await handler(new NextRequest(`http://localhost/api/uploads/${name}/../secret`), {
      params: Promise.resolve({ filename: "../secret" }),
    });
    expect(traversal.status).toBe(404);
  });
});
