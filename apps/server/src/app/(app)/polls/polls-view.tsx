"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, X } from "lucide-react";
import { POLL_MAX_OPTIONS, type Poll } from "@home-cms/shared";
import { ConfirmDelete } from "@/components/confirm-delete";
import { EmptyState } from "@/components/empty-state";
import { PollCard, type PollMember, type PollViewer } from "@/components/poll-card";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { FilterChip } from "@/components/ui/filter-chip";
import { Input } from "@/components/ui/input";
import { toInstant } from "@/lib/calendar/wallTime";
import { useToast } from "@/components/ui/use-toast";

/** Sends a request and gives back its data, or the message to show. */
async function send<T>(url: string, method: string, body?: unknown): Promise<{ data: T } | { problem: string }> {
  const res = await fetch(url, {
    method,
    ...(body === undefined ? {} : { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }),
  }).catch(() => null);
  const answer = await res?.json().catch(() => null);
  return res?.ok && answer ? { data: answer.data } : { problem: answer?.error?.message ?? "Couldn't reach the server. Try again" };
}

export function PollsView({
  polls: serverPolls,
  members,
  viewer,
  canManage,
  timeZone,
}: {
  polls: Poll[];
  members: PollMember[];
  viewer: PollViewer;
  canManage: boolean;
  timeZone: string;
}) {
  const { toast } = useToast();
  const router = useRouter();
  const [polls, setPolls] = useState(serverPolls);
  const [seen, setSeen] = useState(serverPolls);
  if (serverPolls !== seen) {
    setSeen(serverPolls);
    setPolls(serverPolls);
  }
  const [creating, setCreating] = useState(false);
  const replace = (poll: Poll) => setPolls((current) => current.map((p) => (p.id === poll.id ? poll : p)));

  async function end(poll: Poll) {
    const result = await send<Poll>(`/api/polls/${poll.id}/close`, "POST");
    if ("problem" in result) return void toast({ title: result.problem, variant: "destructive" });
    replace(result.data);
  }

  async function remove(poll: Poll) {
    const result = await send(`/api/polls/${poll.id}`, "DELETE");
    if ("problem" in result) return void toast({ title: result.problem, variant: "destructive" });
    setPolls((current) => current.filter((p) => p.id !== poll.id));
  }

  const cards = (shown: Poll[]) => (
    <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2 2xl:grid-cols-3">
      {shown.map((poll) => (
        <PollCard
          key={poll.id}
          poll={poll}
          members={members}
          viewer={viewer}
          timeZone={timeZone}
          onChange={replace}
          onStale={router.refresh}
          actions={
            canManage && (
              <>
                {poll.open && (
                  <Button variant="outline" size="sm" onClick={() => end(poll)}>
                    End poll
                  </Button>
                )}
                <ConfirmDelete
                  className="h-9 w-9"
                  name={poll.question}
                  title="Delete this poll?"
                  description="This deletes the question and its votes. It can't be undone."
                  actionLabel="Delete poll"
                  onConfirm={() => remove(poll)}
                />
              </>
            )
          }
        />
      ))}
    </div>
  );
  const open = polls.filter((poll) => poll.open);
  const ended = polls.filter((poll) => !poll.open);

  return (
    <div className="space-y-6">
      {canManage && (
        <div className="flex justify-end">
          <Button onClick={() => setCreating(true)}>
            <Plus className="h-4 w-4" />
            New poll
          </Button>
        </div>
      )}
      <h2 className="sr-only">Open polls</h2>
      {open.length > 0 ? (
        cards(open)
      ) : (
        <EmptyState
          variant={canManage ? "first-use" : "default"}
          title="No open polls"
          description={canManage ? "Ask what's for dinner, or where to go on Saturday" : "A family manager can start one"}
        />
      )}
      {ended.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-lg font-medium">Results</h2>
          {cards(ended)}
        </section>
      )}
      {creating && (
        <NewPollDialog
          members={members}
          timeZone={timeZone}
          onClose={() => setCreating(false)}
          onCreated={(poll) => {
            setPolls((current) => [poll, ...current]);
            setCreating(false);
          }}
        />
      )}
    </div>
  );
}

function NewPollDialog({
  members,
  timeZone,
  onClose,
  onCreated,
}: {
  members: PollMember[];
  timeZone: string;
  onClose: () => void;
  onCreated: (poll: Poll) => void;
}) {
  const [question, setQuestion] = useState("");
  const [options, setOptions] = useState(["", ""]);
  const [voters, setVoters] = useState(() => new Set(members.map((member) => member.id)));
  const [closesAt, setClosesAt] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const filled = options.map((option) => option.trim()).filter(Boolean);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    const result = await send<Poll>("/api/polls", "POST", {
      question,
      options: filled,
      memberIds: [...voters],
      ...(closesAt ? { closesAt: toInstant(closesAt, timeZone) } : {}),
    });
    setSaving(false);
    if ("problem" in result) setError(result.problem);
    else onCreated(result.data);
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>New poll</DialogTitle>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          {error && (
            <Alert variant="error" title="Couldn't start the poll">
              {error}
            </Alert>
          )}
          <Field label="Question" required>
            {(control) => (
              <Input
                {...control}
                className="min-h-(--touch-target)"
                placeholder="What's for dinner on Friday?"
                maxLength={200}
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
              />
            )}
          </Field>
          <fieldset className="space-y-2">
            <legend className="text-sm font-medium">Choices</legend>
            {options.map((option, i) => (
              <div key={i} className="flex gap-2">
                <Input
                  aria-label={`Choice ${i + 1}`}
                  className="min-h-(--touch-target)"
                  maxLength={100}
                  value={option}
                  onChange={(e) => setOptions((current) => current.map((o, at) => (at === i ? e.target.value : o)))}
                />
                {options.length > 2 && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="min-h-(--touch-target) min-w-(--touch-target)"
                    onClick={() => setOptions((current) => current.filter((_, at) => at !== i))}
                  >
                    <X className="h-4 w-4" aria-hidden />
                    <span className="sr-only">Remove choice {i + 1}</span>
                  </Button>
                )}
              </div>
            ))}
            {options.length < POLL_MAX_OPTIONS && (
              <Button type="button" variant="outline" size="sm" onClick={() => setOptions((current) => [...current, ""])}>
                <Plus className="h-4 w-4" />
                Add choice
              </Button>
            )}
          </fieldset>
          <div role="group" aria-labelledby="poll-voters" className="space-y-2">
            <p id="poll-voters" className="text-sm font-medium">
              Who can vote
            </p>
            <div className="flex flex-wrap gap-2">
              {members.map((member) => (
                <FilterChip
                  key={member.id}
                  pressed={voters.has(member.id)}
                  memberColor={member.avatarColor}
                  onPressedChange={(pressed) =>
                    setVoters((current) => {
                      const next = new Set(current);
                      if (pressed) next.add(member.id);
                      else next.delete(member.id);
                      return next;
                    })
                  }
                >
                  {member.name}
                </FilterChip>
              ))}
            </div>
          </div>
          <Field label="Ends" helper="Leave empty to end it yourself.">
            {(control) => (
              <Input
                {...control}
                type="datetime-local"
                className="min-h-(--touch-target)"
                value={closesAt}
                onChange={(e) => setClosesAt(e.target.value)}
              />
            )}
          </Field>
          <DialogFooter>
            <Button type="button" variant="ghost" className="min-h-(--touch-target)" onClick={onClose}>
              Cancel
            </Button>
            <Button
              type="submit"
              className="min-h-(--touch-target)"
              loading={saving}
              disabled={!question.trim() || filled.length < 2 || voters.size === 0}
            >
              Start poll
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
