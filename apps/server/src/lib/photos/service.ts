import { randomUUID } from "node:crypto";
import { and, asc, count, desc, eq, gt, gte, isNull, lte, or, sql } from "drizzle-orm";
import { PHOTO_LIMIT, UpdatePhotoSchema, type IdleScreen, type Photo } from "@home-cms/shared";
import { ErrorCodes, invalidError, notFoundError, ServiceError } from "@/lib/api/errors";
import { parseInput } from "@/lib/api/parse";
import { addDays } from "@/lib/calendar/dateRange";
import { toWallTime } from "@/lib/calendar/wallTime";
import { householdTimeZone } from "@/lib/date-household";
import { db } from "@/lib/db/client";
import { calendarEvents, photos } from "@/lib/db/schema";
import { deletePhotoFile, detectImageMimeType, savePhoto } from "@/lib/images/uploads";

/** Who asks to change a photo: the family member behind the login, and whether they manage the household. */
export interface PhotoEditor {
  memberId: string | null;
  manager: boolean;
}

const toPhoto = ({ id, takenAt, hidden, addedByMemberId, createdAt }: typeof photos.$inferSelect): Photo => ({
  id,
  takenAt,
  hidden: hidden === 1,
  addedByMemberId,
  createdAt,
});

/** All of them, the last one added first. There are never more than PHOTO_LIMIT. */
export async function getPhotos(): Promise<Photo[]> {
  return (await db.select().from(photos).orderBy(desc(photos.createdAt), desc(sql`rowid`))).map(toPhoto);
}

export async function addPhoto(data: Buffer, takenAt: string | null, addedByMemberId: string | null): Promise<Photo> {
  if (!detectImageMimeType(data)) throw invalidError("Only JPEG, PNG, or WebP images are supported");
  const [stored] = await db.select({ total: count() }).from(photos);
  if (stored!.total >= PHOTO_LIMIT) {
    throw new ServiceError(ErrorCodes.CONFLICT, `There is room for ${PHOTO_LIMIT} photos. Delete some first`, 409);
  }
  const id = randomUUID();
  const fileName = savePhoto(id, data);
  try {
    const [row] = await db
      .insert(photos)
      .values({ id, fileName, takenAt, addedByMemberId, createdAt: new Date().toISOString() })
      .returning();
    return toPhoto(row!);
  } catch (error) {
    deletePhotoFile(fileName);
    throw error;
  }
}

async function photoToChange(id: string, editor: PhotoEditor) {
  const photo = await db.query.photos.findFirst({ where: eq(photos.id, id) });
  if (!photo) throw notFoundError("Photo not found");
  if (!editor.manager && (editor.memberId === null || photo.addedByMemberId !== editor.memberId)) {
    throw new ServiceError(ErrorCodes.FORBIDDEN, "Only a family manager can change someone else's photo", 403);
  }
  return photo;
}

export async function updatePhoto(id: string, input: unknown, editor: PhotoEditor): Promise<Photo> {
  const { hidden } = parseInput(UpdatePhotoSchema, input);
  await photoToChange(id, editor);
  const [row] = await db.update(photos).set({ hidden: hidden ? 1 : 0 }).where(eq(photos.id, id)).returning();
  if (!row) throw notFoundError("Photo not found");
  return toPhoto(row);
}

export async function deletePhoto(id: string, editor: PhotoEditor): Promise<void> {
  const photo = await photoToChange(id, editor);
  // The file first: if it can't be deleted, the photo stays in the list and can be tried again.
  try {
    deletePhotoFile(photo.fileName);
  } catch {
    throw new ServiceError(ErrorCodes.CONFLICT, "Couldn't delete the photo's file. Try again in a moment", 409);
  }
  await db.delete(photos).where(eq(photos.id, id));
}

/** Within seven days, today included, so the name of a day is enough to say when. Today's all-day events come after the ones that still have to start, which say more. */
async function getNextEvent(now: Date): Promise<IdleScreen["nextEvent"]> {
  const nowThere = toWallTime(now.toISOString(), await householdTimeZone());
  const today = nowThere.slice(0, 10);
  const [event] = await db
    .select({ title: calendarEvents.title, startAt: calendarEvents.startAt, allDay: calendarEvents.allDay })
    .from(calendarEvents)
    .where(
      and(
        isNull(calendarEvents.deletedAt),
        isNull(calendarEvents.sourceType),
        or(
          and(eq(calendarEvents.allDay, 0), gt(calendarEvents.startAt, nowThere)),
          and(eq(calendarEvents.allDay, 1), gte(calendarEvents.startAt, today)),
        ),
        lte(calendarEvents.startAt, `${addDays(today, 6)}T23:59:59`),
      ),
    )
    .orderBy(asc(sql`substr(${calendarEvents.startAt}, 1, 10)`), asc(calendarEvents.allDay), asc(calendarEvents.startAt))
    .limit(1);
  return event ? { ...event, allDay: event.allDay === 1 } : null;
}

export async function getIdleScreen(now = new Date()): Promise<IdleScreen> {
  const shown = await db.select({ id: photos.id }).from(photos).where(eq(photos.hidden, 0)).orderBy(desc(photos.createdAt));
  return { photoIds: shown.map((photo) => photo.id), nextEvent: await getNextEvent(now) };
}
