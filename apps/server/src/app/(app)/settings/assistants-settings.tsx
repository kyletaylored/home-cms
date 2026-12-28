import { SETTING_KEYS, type User } from "@/lib/db/schema";
import { getSetting } from "@/lib/db/settings";
import { householdTimeZone } from "@/lib/date-household";
import { listAssistantCandidates } from "@/lib/mcp/candidates";
import { listAssistantActions, listConnections } from "@/lib/mcp/connections";
import { AssistantsSection } from "./assistants-section";

const ACTIVITY_PER_PAGE = 10;

/** Loads Settings > AI assistants. Only render it for a family manager or admin. */
export async function AssistantsSettings({ user }: { user: Pick<User, "id" | "role"> }) {
  const [connections, activity, candidates, timeZone, timeFormat] = await Promise.all([
    listConnections(),
    listAssistantActions(1, ACTIVITY_PER_PAGE),
    listAssistantCandidates(user),
    householdTimeZone(),
    getSetting(SETTING_KEYS.TIME_FORMAT),
  ]);
  return (
    <AssistantsSection
      initialConnections={connections}
      initialActivity={{ ...activity, page: 1, limit: ACTIVITY_PER_PAGE }}
      candidates={candidates}
      timeZone={timeZone}
      hour12={timeFormat !== "24h"}
    />
  );
}
