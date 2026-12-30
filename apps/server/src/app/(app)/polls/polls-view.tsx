"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarPlus, Plus } from "lucide-react";
import type { Poll } from "@home-cms/shared";
import { ConfirmDelete } from "@/components/confirm-delete";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { PollCard, type PollMember, type PollViewer } from "@/components/poll-card";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/use-toast";
import { send } from "@/lib/send";
import { NewPollDialog } from "./new-poll-dialog";
import { PlanWinnerDialog, type PollOption } from "./plan-winner-dialog";

export function PollsView({
  polls: serverPolls,
  members,
  viewer,
  canManage,
  timeZone,
  today,
}: {
  polls: Poll[];
  members: PollMember[];
  viewer: PollViewer;
  canManage: boolean;
  timeZone: string;
  /** The household's date (YYYY-MM-DD). */
  today: string;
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
  const [planning, setPlanning] = useState<PollOption | null>(null);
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
          winnerAction={
            canManage
              ? (option) => (
                  <Button variant="outline" size="sm" onClick={() => setPlanning(option)} aria-label={`Plan it: ${option.label}`}>
                    <CalendarPlus className="h-4 w-4" />
                    Plan it
                  </Button>
                )
              : undefined
          }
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
      <PageHeader
        title="Polls"
        description="Decide together. The result shows when a poll ends."
        actions={
          canManage && (
            <Button size="lg" onClick={() => setCreating(true)}>
              <Plus className="h-4 w-4" />
              New poll
            </Button>
          )
        }
      />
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
          <h2 className="text-xl font-bold">Results</h2>
          {cards(ended)}
        </section>
      )}
      {planning && <PlanWinnerDialog option={planning} today={today} onClose={() => setPlanning(null)} />}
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
