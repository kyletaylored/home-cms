import type { JobSchedule } from "@home-cms/shared";

export type JobTrigger = "schedule" | "catchup" | "manual";

export interface JobContext {
  now: Date;
  timeZone: string;
  trigger: JobTrigger;
}

export interface JobResult {
  summary?: string;
}

export interface JobDefinition {
  id: string;
  name: string;
  description: string;
  schedule: JobSchedule;
  run: (ctx: JobContext) => Promise<JobResult | void>;
}
