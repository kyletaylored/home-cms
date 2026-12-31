import type { JobSchedule } from "@home-cms/shared";

export type JobTrigger = "schedule" | "catchup" | "manual";

export interface JobContext {
  now: Date;
  timeZone: string;
  trigger: JobTrigger;
}

export interface JobResult {
  summary?: string;
  status?: "success" | "skipped";
}

export interface JobDefinition {
  id: string;
  name: string;
  description: string;
  schedule: JobSchedule;
  /** Optional dynamic schedule override (e.g. backup frequency configured in Settings). */
  resolveSchedule?: () => Promise<JobSchedule>;
  /** Optional enable check. When false, scheduled ticks skip the job (manual runs still work). */
  isEnabled?: () => Promise<boolean>;
  /** Called when a run fails and the one before it failed too. */
  onRepeatedFailure?: (now: Date) => Promise<void>;
  run: (ctx: JobContext) => Promise<JobResult | void>;
}
