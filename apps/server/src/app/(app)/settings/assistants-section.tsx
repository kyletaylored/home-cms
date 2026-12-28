"use client";

import { useRef, useState } from "react";
import { Pencil } from "lucide-react";
import type { AssistantAction, CreateMcpConnectionResponse, McpConnection } from "@home-cms/shared";
import { ConfirmDelete } from "@/components/confirm-delete";
import { EmptyState } from "@/components/empty-state";
import { SettingsSection } from "@/components/settings-section";
import { Button } from "@/components/ui/button";
import { Pagination, pageCount } from "@/components/ui/pagination";
import { useToast } from "@/components/ui/use-toast";
import { describeAccess, describeWithheld } from "@/lib/mcp/access";
import { AssistantDialog, type AssistantCandidate, type ConnectionInput } from "./assistant-dialog";
import { AssistantSetup } from "./assistant-setup";

export interface ActivityPage {
  items: AssistantAction[];
  total: number;
  page: number;
  limit: number;
}

type Envelope<T> = { data?: T | null; error?: { message?: string } | null } | null;

const UNREACHABLE = "Couldn't reach the server. Try again";

async function request<T>(url: string, method = "GET", body?: unknown): Promise<{ status: number; json: Envelope<T> }> {
  const res = await fetch(url, {
    method,
    ...(body !== undefined && { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }),
  }).catch(() => null);
  return { status: res?.status ?? 0, json: ((await res?.json().catch(() => null)) ?? null) as Envelope<T> };
}

/** Settings > AI assistants: who may connect, what they can do, and what they changed. */
export function AssistantsSection({
  initialConnections,
  initialActivity,
  candidates,
  timeZone,
  hour12,
}: {
  initialConnections: McpConnection[];
  initialActivity: ActivityPage;
  /** The people the signed-in user may connect an assistant for, themselves first. */
  candidates: AssistantCandidate[];
  timeZone: string;
  hour12: boolean;
}) {
  const { toast } = useToast();
  const [connections, setConnections] = useState(initialConnections);
  const [editing, setEditing] = useState<McpConnection | "new" | null>(null);
  const [created, setCreated] = useState<CreateMcpConnectionResponse | null>(null);
  /** The button that opened the dialog, to give focus back to. */
  const opener = useRef<HTMLElement | null>(null);

  function open(target: McpConnection | "new", event: React.MouseEvent<HTMLElement>) {
    opener.current = event.currentTarget;
    setEditing(target);
  }

  const formatTime = (iso: string) =>
    new Date(iso).toLocaleString("en-US", {
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
      hour12,
      timeZone,
    });

  async function save(input: ConnectionInput): Promise<string | null> {
    if (editing === "new") {
      const { json } = await request<CreateMcpConnectionResponse>("/api/mcp-connections", "POST", input);
      const result = json?.data;
      if (!result) return json?.error?.message ?? UNREACHABLE;
      setConnections((current) => [result.connection, ...current]);
      setCreated(result);
    } else if (editing) {
      const { name, permissions } = input;
      const { json } = await request<McpConnection>(`/api/mcp-connections/${editing.id}`, "PATCH", { name, permissions });
      const result = json?.data;
      if (!result) return json?.error?.message ?? UNREACHABLE;
      setConnections((current) => current.map((other) => (other.id === result.id ? result : other)));
      toast({ title: `${result.name} saved` });
    }
    setEditing(null);
    return null;
  }

  async function disconnect(connection: McpConnection) {
    const { status } = await request(`/api/mcp-connections/${connection.id}`, "DELETE");
    // 404: already disconnected somewhere else.
    if (status !== 200 && status !== 404) {
      toast({ title: `Couldn't disconnect ${connection.name}. It can still use Home CMS`, variant: "destructive" });
      return;
    }
    setConnections((current) => current.filter((other) => other.id !== connection.id));
    if (created?.connection.id === connection.id) setCreated(null);
    toast({ title: `${connection.name} disconnected` });
  }

  return (
    <SettingsSection
      id="assistants"
      title="AI assistants"
      description="Let an assistant such as Claude use Home CMS from a computer on your home network. It can never open Settings, manage logins or spend points or money."
    >
      {created && (
        <AssistantSetup created={created} origin={window.location.origin} onDone={() => setCreated(null)} />
      )}

      {connections.length === 0 ? (
        <EmptyState
          variant="first-use"
          title="No assistants connected"
          action={
            candidates.length > 0 && (
              <Button type="button" variant="outline" onClick={(event) => open("new", event)}>
                Connect an assistant
              </Button>
            )
          }
        />
      ) : (
        <>
          <ul className="divide-y divide-border rounded-lg border">
            {connections.map((connection) => {
              const withheld = describeWithheld(connection.permissions, connection.effectivePermissions);
              const mayChange = candidates.some((candidate) => candidate.id === connection.memberId);
              return (
                <li key={connection.id} className="flex items-center justify-between gap-3 px-4 py-3">
                  <div className="min-w-0 space-y-1 text-sm text-muted-foreground">
                    <p className="truncate font-medium text-foreground">{connection.name}</p>
                    <p>{describeAccess(connection.effectivePermissions)}</p>
                    {withheld && (
                      <p>
                        Held back because of {connection.memberName}&apos;s role: {withheld}
                      </p>
                    )}
                    <p>
                      Acts as {connection.memberName} ·{" "}
                      {connection.lastUsedAt ? `Last used ${formatTime(connection.lastUsedAt)}` : "Never used"}
                      {connection.createdByName &&
                        connection.createdByMemberId !== connection.memberId &&
                        ` · Added by ${connection.createdByName}`}
                    </p>
                  </div>
                  <div className="flex shrink-0">
                    {mayChange && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label={`Change ${connection.name}`}
                        onClick={(event) => open(connection, event)}
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                    )}
                    <ConfirmDelete
                      name={connection.name}
                      title={`Disconnect ${connection.name}`}
                      description="It loses access at once. What it changed stays. To use it again, connect it as a new assistant."
                      actionLabel="Disconnect"
                      triggerLabel={`Disconnect ${connection.name}`}
                      onConfirm={() => void disconnect(connection)}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
          {/* Another one would take the place of a secret that is only shown once. */}
          {!created && (
            <Button type="button" variant="outline" onClick={(event) => open("new", event)}>
              Connect an assistant
            </Button>
          )}
        </>
      )}

      {(connections.length > 0 || initialActivity.total > 0) && (
        <Activity initial={initialActivity} formatTime={formatTime} />
      )}

      {editing && (
        <AssistantDialog
          key={editing === "new" ? "new" : editing.id}
          connection={editing === "new" ? null : editing}
          candidates={candidates}
          onSave={save}
          onClose={() => setEditing(null)}
          returnFocus={() => opener.current?.focus()}
        />
      )}
    </SettingsSection>
  );
}

function Activity({ initial, formatTime }: { initial: ActivityPage; formatTime: (iso: string) => string }) {
  const { toast } = useToast();
  const [activity, setActivity] = useState(initial);
  const [loading, setLoading] = useState(false);

  async function load(page: number) {
    setLoading(true);
    const { json } = await request<ActivityPage>(`/api/assistant-actions?page=${page}&limit=${initial.limit}`);
    setLoading(false);
    if (json?.data) setActivity(json.data);
    else toast({ title: json?.error?.message ?? UNREACHABLE, variant: "destructive" });
  }

  const pages = pageCount(activity.total, activity.limit);
  return (
    <div className="space-y-3" aria-busy={loading}>
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-sm font-medium">What assistants changed</h3>
        <Button type="button" variant="ghost" loading={loading} onClick={() => void load(1)}>
          Refresh
        </Button>
      </div>
      {activity.items.length === 0 ? (
        <p className="text-sm text-muted-foreground">Nothing in the last 90 days</p>
      ) : (
        <ul className="divide-y divide-border rounded-lg border" data-testid="assistant-activity">
          {activity.items.map((action) => (
            <li key={action.id} className="px-4 py-3 text-sm">
              <p className="break-words">{action.summary}</p>
              <p className="text-muted-foreground">
                {action.connectionName}
                {action.memberName && ` as ${action.memberName}`} ·{" "}
                <time dateTime={action.createdAt}>{formatTime(action.createdAt)}</time>
              </p>
            </li>
          ))}
        </ul>
      )}
      {pages > 1 && <Pagination page={activity.page} pages={pages} onPageChange={(page) => void load(page)} />}
    </div>
  );
}
