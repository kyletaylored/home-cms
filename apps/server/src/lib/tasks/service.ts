import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { CreateTaskSchema, UpdateTaskSchema } from "@home-cms/shared";
import { ErrorCodes, notFoundError, ServiceError } from "@/lib/api/errors";
import { parseInput } from "@/lib/api/parse";
import { deleteMaterializedCalendarEvents } from "@/lib/calendar/materialize";
import { db } from "@/lib/db/client";
import { tasks } from "@/lib/db/schema";

export async function listTasks() {
  return db.select().from(tasks);
}

export async function getTask(taskId: string) {
  const task = await db.query.tasks.findFirst({ where: eq(tasks.id, taskId) });
  if (!task) throw notFoundError("Task not found");
  return task;
}

export async function createTask(input: unknown, memberId: string | null) {
  const data = parseInput(CreateTaskSchema, input);
  const values = {
    id: randomUUID(),
    title: data.title,
    description: data.description ?? null,
    dueAt: data.dueAt ?? null,
    assignedMemberId: data.assignedMemberId ?? null,
    completedAt: null,
    createdByMemberId: memberId,
  };
  const [task] = await db.insert(tasks).values(values).returning();
  return task!;
}

// Also how a task gets marked complete/reopened — set/clear completedAt.
export async function updateTask(taskId: string, input: unknown, options: { onlyComplete?: boolean } = {}) {
  await getTask(taskId);
  const data = parseInput(UpdateTaskSchema, input);
  if (options.onlyComplete && Object.keys(data).some((field) => field !== "completedAt")) {
    throw new ServiceError(ErrorCodes.FORBIDDEN, "A kitchen screen or a child can only mark tasks done or not done", 403);
  }
  await db.update(tasks).set(data).where(eq(tasks.id, taskId));
  return getTask(taskId);
}

export async function deleteTask(taskId: string) {
  const task = await getTask(taskId);
  await db.delete(tasks).where(eq(tasks.id, taskId));
  await deleteMaterializedCalendarEvents("task", taskId);
  return task;
}
