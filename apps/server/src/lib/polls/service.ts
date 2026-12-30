import { randomUUID } from "node:crypto";
import { and, asc, desc, eq, inArray, sql } from "drizzle-orm";
import { CreatePollSchema, VotePollSchema, type Poll } from "@home-cms/shared";
import { ErrorCodes, invalidError, notFoundError, ServiceError } from "@/lib/api/errors";
import { parseInput } from "@/lib/api/parse";
import { db } from "@/lib/db/client";
import { familyMembers, pollOptions, polls, pollVoters } from "@/lib/db/schema";

const LISTED = 50;

type PollRow = typeof polls.$inferSelect;

const isOpen = (poll: PollRow, now: string) => !poll.closedAt && (!poll.closesAt || poll.closesAt > now);

/**
 * Open polls first, newest on top, then results, the last to end on top. `viewerId` is the signed-in member; a kitchen
 * screen has none.
 */
export async function getPolls(
  viewerId: string | null,
  { pollId, limit = LISTED }: { pollId?: string; limit?: number } = {},
): Promise<Poll[]> {
  const now = new Date().toISOString();
  const open = sql`(${polls.closedAt} IS NULL AND (${polls.closesAt} IS NULL OR ${polls.closesAt} > ${now}))`;
  const rows = await db
    .select()
    .from(polls)
    .where(pollId ? eq(polls.id, pollId) : undefined)
    .orderBy(desc(open), desc(sql`CASE WHEN ${open} THEN ${polls.createdAt} ELSE coalesce(${polls.closedAt}, ${polls.closesAt}) END`))
    .limit(limit);
  const ids = rows.map((poll) => poll.id);
  const options = await db.select().from(pollOptions).where(inArray(pollOptions.pollId, ids)).orderBy(asc(pollOptions.sortOrder));
  // In the order they were picked, so a name stays in the same place on the screen.
  const voters = await db.select().from(pollVoters).where(inArray(pollVoters.pollId, ids)).orderBy(sql`rowid`);
  return rows.map((poll) => {
      const open = isOpen(poll, now);
      const own = voters.filter((voter) => voter.pollId === poll.id);
      const counted = options
        .filter((option) => option.pollId === poll.id)
        .map((option) => ({ ...option, count: own.filter((voter) => voter.optionId === option.id).length }));
      const most = Math.max(...counted.map((option) => option.count));
      return {
        id: poll.id,
        question: poll.question,
        closesAt: poll.closesAt,
        open,
        createdByMemberId: poll.createdByMemberId,
        createdAt: poll.createdAt,
        options: counted.map(({ id, label, count }) => ({
          id,
          label,
          votes: open ? null : count,
          won: !open && count > 0 && count === most,
        })),
        voters: own.map(({ memberId, optionId }) => ({ memberId, voted: optionId !== null })),
        myOptionId: own.find((voter) => voter.memberId === viewerId)?.optionId ?? null,
      };
    });
}

async function getPoll(pollId: string, viewerId: string | null): Promise<Poll> {
  const [poll] = await getPolls(viewerId, { pollId });
  if (!poll) throw notFoundError("Poll not found");
  return poll;
}

export async function createPoll(input: unknown, createdByMemberId: string | null): Promise<Poll> {
  const parsed = CreatePollSchema.safeParse(input);
  if (!parsed.success) throw invalidError(parsed.error.issues[0]?.message ?? "Invalid poll");
  const { question, options, closesAt } = parsed.data;
  const memberIds = [...new Set(parsed.data.memberIds)];
  const now = new Date();
  if (closesAt && Date.parse(closesAt) <= now.getTime()) throw invalidError("Choose an end time that is still to come");
  const known = await db.select({ id: familyMembers.id }).from(familyMembers).where(inArray(familyMembers.id, memberIds));
  if (known.length !== memberIds.length) throw notFoundError("Family member not found");

  const id = randomUUID();
  db.transaction((tx) => {
    tx.insert(polls)
      .values({
        id,
        question,
        closesAt: closesAt ? new Date(closesAt).toISOString() : null,
        createdByMemberId,
        createdAt: now.toISOString(),
      })
      .run();
    tx.insert(pollOptions).values(options.map((label, sortOrder) => ({ id: randomUUID(), pollId: id, label, sortOrder }))).run();
    tx.insert(pollVoters).values(memberIds.map((memberId) => ({ pollId: id, memberId }))).run();
  });
  return getPoll(id, createdByMemberId);
}

/** Records a member's vote, or changes it. */
export async function votePoll(
  pollId: string,
  input: unknown,
  options: { viewerId: string | null; mayVoteFor?: (memberId: string) => Promise<boolean> },
): Promise<Poll> {
  const { memberId, optionId } = parseInput(VotePollSchema, input);
  if (options.mayVoteFor && !(await options.mayVoteFor(memberId))) {
    throw new ServiceError(ErrorCodes.FORBIDDEN, "You can only vote for yourself", 403);
  }
  // Checked and written in one go, so a vote can't slip in after the poll ends.
  db.transaction((tx) => {
    const poll = tx.select().from(polls).where(eq(polls.id, pollId)).get();
    if (!poll) throw notFoundError("Poll not found");
    if (!isOpen(poll, new Date().toISOString())) throw new ServiceError(ErrorCodes.CONFLICT, "This poll has ended", 409);
    const option = tx
      .select({ id: pollOptions.id })
      .from(pollOptions)
      .where(and(eq(pollOptions.id, optionId), eq(pollOptions.pollId, pollId)))
      .get();
    if (!option) throw notFoundError("Choice not found");
    const { changes } = tx
      .update(pollVoters)
      .set({ optionId })
      .where(and(eq(pollVoters.pollId, pollId), eq(pollVoters.memberId, memberId)))
      .run();
    if (changes === 0) throw new ServiceError(ErrorCodes.FORBIDDEN, "This person can't vote in this poll", 403);
  });
  return getPoll(pollId, options.viewerId);
}

/** Ends a poll now. One that has already ended stays as it is. */
export async function closePoll(pollId: string, viewerId: string | null): Promise<Poll> {
  const poll = await getPoll(pollId, viewerId);
  if (!poll.open) return poll;
  await db.update(polls).set({ closedAt: new Date().toISOString() }).where(eq(polls.id, pollId));
  return getPoll(pollId, viewerId);
}

export async function deletePoll(pollId: string): Promise<void> {
  const { changes } = await db.delete(polls).where(eq(polls.id, pollId));
  if (changes === 0) throw notFoundError("Poll not found");
}
