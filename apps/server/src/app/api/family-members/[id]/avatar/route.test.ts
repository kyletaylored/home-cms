import { randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { NextRequest } from "next/server";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { familyMembers, users } from "@/lib/db/schema";
import { signAccessToken } from "@/lib/auth/jwt";
import { createFamilyMember } from "@/test/fixtures";
import { MEMBER_AVATAR_UPLOADS_DIR, deleteMemberAvatar } from "@/lib/images/uploads";
import { POST as UPLOAD_AVATAR, DELETE as DELETE_AVATAR } from "./route";
import { DELETE as DELETE_MEMBER } from "../route";

const JPEG_BYTES = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46]);
const PNG_BYTES = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00]);
const WEBP_BYTES = Buffer.from("RIFF\x24\x00\x00\x00WEBPVP8 ", "latin1");

let managerAuth: string;
let householdMemberAuth: string;
const createdUrls: string[] = [];

function avatarFilePath(avatarUrl: string): string {
  const filename = avatarUrl.replace("/api/uploads/members/", "");
  return join(MEMBER_AVATAR_UPLOADS_DIR, filename);
}

function multipartReq(url: string, auth: string, file: File) {
  const formData = new FormData();
  formData.append("image", file);
  return new NextRequest(url, {
    method: "POST",
    headers: { Authorization: auth },
    body: formData,
  });
}

beforeAll(async () => {
  const managerId = randomUUID();
  const viewerId = randomUUID();
  await db.insert(users).values([
    {
      id: managerId,
      name: "Manager",
      username: `fm_${randomUUID().slice(0, 8)}`,
      passwordHash: "x",
      role: "family_manager",
    },
    {
      id: viewerId,
      name: "Viewer",
      username: `hm_${randomUUID().slice(0, 8)}`,
      passwordHash: "x",
      role: "household_member",
    },
  ]);
  managerAuth = `Bearer ${await signAccessToken(managerId)}`;
  householdMemberAuth = `Bearer ${await signAccessToken(viewerId)}`;
});

afterEach(() => {
  while (createdUrls.length > 0) {
    deleteMemberAvatar(createdUrls.pop());
  }
});

describe("/api/family-members/[id]/avatar", () => {
  it("enforces family_manager role on POST and DELETE", async () => {
    const memberId = await createFamilyMember("Role Test", 1);
    const postRes = await UPLOAD_AVATAR(
      multipartReq(
        `http://localhost/api/family-members/${memberId}/avatar`,
        householdMemberAuth,
        new File([PNG_BYTES], "avatar.png", { type: "image/png" }),
      ),
      { params: Promise.resolve({ id: memberId }) },
    );
    expect(postRes.status).toBe(403);

    const deleteRes = await DELETE_AVATAR(
      new NextRequest(`http://localhost/api/family-members/${memberId}/avatar`, {
        method: "DELETE",
        headers: { Authorization: householdMemberAuth },
      }),
      { params: Promise.resolve({ id: memberId }) },
    );
    expect(deleteRes.status).toBe(403);
  });

  it("returns 404 when the family member does not exist", async () => {
    const missingId = randomUUID();
    const postRes = await UPLOAD_AVATAR(
      multipartReq(
        `http://localhost/api/family-members/${missingId}/avatar`,
        managerAuth,
        new File([PNG_BYTES], "avatar.png", { type: "image/png" }),
      ),
      { params: Promise.resolve({ id: missingId }) },
    );
    expect(postRes.status).toBe(404);

    const deleteRes = await DELETE_AVATAR(
      new NextRequest(`http://localhost/api/family-members/${missingId}/avatar`, {
        method: "DELETE",
        headers: { Authorization: managerAuth },
      }),
      { params: Promise.resolve({ id: missingId }) },
    );
    expect(deleteRes.status).toBe(404);
  });

  it("rejects non-image magic bytes even with an image extension", async () => {
    const memberId = await createFamilyMember("Bad Magic", 1);
    const res = await UPLOAD_AVATAR(
      multipartReq(
        `http://localhost/api/family-members/${memberId}/avatar`,
        managerAuth,
        new File([Buffer.from("not an image")], "avatar.png", { type: "image/png" }),
      ),
      { params: Promise.resolve({ id: memberId }) },
    );
    expect(res.status).toBe(400);
    const json = await res.json();
    expect(json.error.message).toBe("Only JPEG, PNG, or WebP images are supported");
  });

  it("rejects uploads larger than 5MB", async () => {
    const memberId = await createFamilyMember("Too Big", 1);
    const oversized = Buffer.alloc(5 * 1024 * 1024 + 1);
    PNG_BYTES.copy(oversized);
    const res = await UPLOAD_AVATAR(
      multipartReq(
        `http://localhost/api/family-members/${memberId}/avatar`,
        managerAuth,
        new File([oversized], "huge.png", { type: "image/png" }),
      ),
      { params: Promise.resolve({ id: memberId }) },
    );
    expect(res.status).toBe(400);
    const json = await res.json();
    expect(json.error.message).toBe("Image must be under 5MB");
  });

  it("uploads valid PNG, JPEG, and WebP images, replaces previous files, and deletes cleanly", async () => {
    const memberId = await createFamilyMember("Upload Kid", 1);

    let previousUrl: string | null = null;
    for (const [label, bytes, expectedExt] of [
      ["png", PNG_BYTES, ".png"],
      ["jpg", JPEG_BYTES, ".jpg"],
      ["webp", WEBP_BYTES, ".webp"],
    ] as const) {
      const res = await UPLOAD_AVATAR(
        multipartReq(
          `http://localhost/api/family-members/${memberId}/avatar`,
          managerAuth,
          new File([bytes], `photo.${label}`, { type: `image/${label === "jpg" ? "jpeg" : label}` }),
        ),
        { params: Promise.resolve({ id: memberId }) },
      );
      expect(res.status).toBe(200);
      const json = await res.json();
      const avatarUrl: string = json.data.avatarUrl;
      createdUrls.push(avatarUrl);
      expect(avatarUrl.startsWith("/api/uploads/members/")).toBe(true);
      expect(avatarUrl.endsWith(expectedExt)).toBe(true);
      expect(existsSync(avatarFilePath(avatarUrl))).toBe(true);

      if (previousUrl && previousUrl !== avatarUrl) {
        expect(existsSync(avatarFilePath(previousUrl))).toBe(false);
      }
      previousUrl = avatarUrl;

      const row = await db.query.familyMembers.findFirst({ where: eq(familyMembers.id, memberId) });
      expect(row?.avatarUrl).toBe(avatarUrl);
    }

    const delRes = await DELETE_AVATAR(
      new NextRequest(`http://localhost/api/family-members/${memberId}/avatar`, {
        method: "DELETE",
        headers: { Authorization: managerAuth },
      }),
      { params: Promise.resolve({ id: memberId }) },
    );
    expect(delRes.status).toBe(200);
    expect(existsSync(avatarFilePath(previousUrl!))).toBe(false);

    const row = await db.query.familyMembers.findFirst({ where: eq(familyMembers.id, memberId) });
    expect(row?.avatarUrl).toBeNull();
  });

  it("removes the uploaded avatar file when the family member is deleted", async () => {
    const memberId = await createFamilyMember("Delete Me", 1);
    const uploadRes = await UPLOAD_AVATAR(
      multipartReq(
        `http://localhost/api/family-members/${memberId}/avatar`,
        managerAuth,
        new File([PNG_BYTES], "avatar.png", { type: "image/png" }),
      ),
      { params: Promise.resolve({ id: memberId }) },
    );
    expect(uploadRes.status).toBe(200);
    const { data } = await uploadRes.json();
    const avatarUrl: string = data.avatarUrl;
    createdUrls.push(avatarUrl);
    expect(existsSync(avatarFilePath(avatarUrl))).toBe(true);

    const delMemberRes = await DELETE_MEMBER(
      new NextRequest(`http://localhost/api/family-members/${memberId}`, {
        method: "DELETE",
        headers: { Authorization: managerAuth },
      }),
      { params: Promise.resolve({ id: memberId }) },
    );
    expect(delMemberRes.status).toBe(200);
    expect(existsSync(avatarFilePath(avatarUrl))).toBe(false);
  });
});
