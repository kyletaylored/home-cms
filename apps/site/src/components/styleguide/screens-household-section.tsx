import { MEMBER_COLORS, type MemberBalance, type Poll } from "@home-cms/shared";
import { Banknote } from "lucide-react";
import { useState } from "react";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Toaster } from "@/components/ui/toaster";
import { toast } from "@/components/ui/use-toast";
import { ChoreCard, ChoreGroupHeader } from "@/components/chore-card";
import { ConfirmDelete } from "@/components/confirm-delete";
import { FamilyBalancesWidget } from "@/components/dashboard/widgets/family-balances-widget";
import { LeaderboardWidget } from "@/components/dashboard/widgets/leaderboard-widget";
import { EmptyState } from "@/components/empty-state";
import { MemberAvatar } from "@/components/member-avatar";
import { MemberBalanceCard } from "@/components/member-balance-card";
import { MemberDot } from "@/components/member-dot";
import { PinPad } from "@/components/pin-pad";
import { IdleScreenView } from "@/components/idle-screen";
import { PollCard } from "@/components/poll-card";
import { ScreenShots } from "./screen-shots";
import { Section, Specimen } from "./specimen";

const [SAM, MAYA, JO] = MEMBER_COLORS;

const MEMBERS = [
  { id: "m1", name: "Sam", avatarColor: SAM },
  { id: "m2", name: "Maya", avatarColor: MAYA },
  { id: "m3", name: "Jo", avatarColor: JO },
];

const BALANCES: MemberBalance[] = [
  { memberId: "m1", points: 85, currencyCents: 1250 },
  { memberId: "m2", points: 40, currencyCents: 300 },
  { memberId: "m3", points: 120, currencyCents: 0 },
];

const POLL: Poll = {
  id: "p1",
  question: "What's for dinner on Friday?",
  closesAt: null,
  open: true,
  createdByMemberId: "m1",
  createdAt: "2026-01-01T12:00:00.000Z",
  options: [
    { id: "o1", label: "Homemade pizza", votes: null, won: false, recipeId: null, avoidanceFlags: [] },
    { id: "o2", label: "Tacos", votes: null, won: false, recipeId: null, avoidanceFlags: [] },
  ],
  voters: [
    { memberId: "m1", voted: true },
    { memberId: "m2", voted: false },
    { memberId: "m3", voted: true },
  ],
  myOptionId: null,
};
const ENDED_POLL: Poll = {
  ...POLL,
  open: false,
  options: [
    { id: "o1", label: "Homemade pizza", votes: 2, won: true, recipeId: null, avoidanceFlags: [] },
    { id: "o2", label: "Tacos", votes: 0, won: false, recipeId: null, avoidanceFlags: [] },
  ],
};
const POLL_PROPS = { members: MEMBERS, viewer: { memberId: null, onlySelf: false }, timeZone: "UTC", onChange: () => {}, onStale: () => {} };

const IDLE_PROPS = {
  photo: null,
  nextEvent: { title: "Soccer practice", startAt: "2026-01-01T16:00:00", allDay: false },
  now: new Date("2026-01-01T14:05:00Z"),
  timeZone: "UTC",
  hour12: true,
};

export function PhotosSection() {
  return (
    <Section
      id="photos"
      title="Photos and idle screen"
      description="What a kitchen screen shows when nobody touches it. It has its own dark colors, whatever the household's theme, so a photo stands out and the room stays calm."
    >
      <ScreenShots screen="idle-screen" title="Idle screen" />
      <ScreenShots screen="photos" title="Photos" />
      <div className="grid gap-5 md:grid-cols-2">
        <Specimen
          label="By day"
          source="components/idle-screen.tsx"
          isNew
          rule="The whole photo shows, never cropped, and fades into the next one after 20 seconds. The time and the next event sit on one quiet bar. A tap anywhere goes Home."
        >
          <div className="dark relative h-72 overflow-hidden rounded-lg bg-background text-foreground">
            <IdleScreenView {...IDLE_PROPS} night={false} />
          </div>
        </Specimen>
        <Specimen
          label="At night"
          source="components/idle-screen.tsx"
          isNew
          rule="Only the time, dim on purpose: it must not light up the room. This is the one place where text may have low contrast."
        >
          <div className="dark relative h-72 overflow-hidden rounded-lg bg-background text-foreground">
            <IdleScreenView {...IDLE_PROPS} night />
          </div>
        </Specimen>
      </div>
    </Section>
  );
}

export function PollsSection() {
  return (
    <Section
      id="polls"
      title="Polls"
      description="One question, a few choices, one vote each. The same card is on the Polls page and in the Home widget."
    >
      <ScreenShots screen="polls" title="Polls" />
      <div className="grid gap-5 md:grid-cols-2">
        <Specimen
          label="Open poll"
          source="components/poll-card.tsx"
          isNew
          rule="On a shared screen you tap your name, then your choice, and the name clears for the next person. A check shows who has voted, never what they chose. A recipe shows what the voters avoid in it."
        >
          <PollCard poll={POLL} {...POLL_PROPS} />
        </Specimen>
        <Specimen
          label="Ended poll"
          source="components/poll-card.tsx"
          isNew
          rule="The winner is named in words as well as in green, and a tie is called a tie. Bars are quiet, and the counts beside them carry the numbers. A manager can plan the winner, and nothing is planned by itself."
        >
          <PollCard
            poll={ENDED_POLL}
            {...POLL_PROPS}
            winnerAction={() => (
              <Button variant="outline" size="sm">
                Plan it
              </Button>
            )}
          />
        </Specimen>
      </div>
    </Section>
  );
}

function PinPadDemo() {
  const [pin, setPin] = useState("12");
  return <PinPad value={pin} onChange={setPin} />;
}

export function ChoresSection() {
  return (
    <Section
      id="chores"
      title="Chores"
      description="Two views of the same data. Children see today's chores as big tap targets grouped by person. Parents manage the list, assignments and rewards from a separate page."
    >
      <ScreenShots screen="chores" title="Chores, the child view" />
      <div className="grid gap-5 md:grid-cols-2">
        <Specimen
          label="Chore card, open and done"
          source="components/chore-card.tsx"
          isNew
          rule="Ninety-six pixels tall, so it works on a wall display and for small hands. One tap marks it done. Done is struck through with a check and can't be tapped again; the owner's fill goes, so what is left to do stands out."
        >
          <div className="space-y-3">
            <ChoreCard name="Feed the cat" icon="🐱" reward="5 pts" color={SAM} done={false} onTap={() => {}} />
            <ChoreCard name="Set the table" icon="🍽️" reward="10 pts · $1.00" color={MAYA} done onTap={() => {}} />
          </div>
        </Specimen>
        <Specimen
          label="Group header"
          source="components/chore-card.tsx"
          isNew
          rule="Each group starts with the person's avatar, their name and a count, so colour never stands alone. Chores nobody owns go under Anyone, and a tap asks who did it."
        >
          <div className="space-y-2">
            <ChoreGroupHeader title="Sam" count={3} avatarColor={SAM} />
            <ChoreGroupHeader title="Anyone" count={1} anyone />
            <ChoreGroupHeader title="Done today" count={2} />
          </div>
        </Specimen>
        <Specimen
          label="Empty and loading"
          source="components/empty-state.tsx, components/ui/skeleton.tsx"
          rule="Nothing due says so in plain words and when chores will appear. While the board loads, show card-shaped skeletons of the same height so the page doesn't jump."
        >
          <div className="space-y-3">
            <EmptyState title="No chores due today" description="Chores show up here on the days they are due." />
            <div aria-busy="true" aria-label="Loading chores" className="space-y-3">
              <Skeleton className="h-24 w-full rounded-lg" />
            </div>
          </div>
        </Specimen>
        <Specimen
          label="PIN entry"
          source="components/pin-pad.tsx"
          rule="Anything that spends points or pays out cash asks a parent for the PIN. Keys are 56px tall for touch, the dots show progress without revealing digits, and the dialog's own button submits."
        >
          <PinPadDemo />
        </Specimen>
      </div>
      <ScreenShots screen="chores-manage" title="Chores, the parent view" />
      <div className="grid gap-5 md:grid-cols-2">
        <Specimen
          label="Parent view: delete a chore"
          source="components/confirm-delete.tsx"
          rule="The manage page is a dense list with 40px actions for a parent at a desk or tablet. Delete is the only destructive action and always confirms first."
        >
          <div className="flex items-center justify-between gap-3 rounded-lg border p-3">
            <span className="flex items-center gap-2 text-sm">
              <MemberDot color={SAM} /> Dishes <span className="text-muted-foreground">Sam, every day</span>
            </span>
            <ConfirmDelete
              className="h-10 w-10"
              name="Dishes"
              title="Delete Dishes"
              description="This removes the chore, its assignments and its history. It can't be undone."
              actionLabel="Delete chore"
              onConfirm={() => {}}
            />
          </div>
        </Specimen>
        <Specimen
          label="Phone"
          rule="Below 640px the groups stack in one column and the cards keep their full width and height. Dialogs rise from the bottom as a sheet."
        >
          <div className="mx-auto w-full max-w-[20rem]">
            <ChoreCard name="Take out the bins" icon="🗑️" reward="10 pts" color={JO} done={false} onTap={() => {}} />
          </div>
        </Specimen>
      </div>
    </Section>
  );
}

export function RewardsSection() {
  return (
    <Section
      id="rewards"
      title="Rewards"
      description="Points and cash earned from chores. Children see what they can afford; spending a balance always needs a parent's PIN."
    >
      <ScreenShots screen="rewards" title="Rewards" />
      <div className="grid gap-5 md:grid-cols-2">
        <Specimen
          label="Balance card"
          source="components/member-balance-card.tsx"
          isNew
          rule="Name, Kid or Parent, points and cash. A kid also gets a progress bar toward the nearest reward, with the numbers in words beside it. Actions such as Record payout go inside the card."
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <MemberBalanceCard name="Sam" isKid avatarColor={SAM} points={85} cash="$12.50" nextRewardCost={100}>
              <Button size="sm" variant="outline" className="w-full">
                <Banknote className="h-4 w-4" />
                Record payout
              </Button>
            </MemberBalanceCard>
            <MemberBalanceCard name="Alex" isKid={false} avatarColor={MAYA} points={0} cash="$0.00" />
          </div>
        </Specimen>
        <Specimen
          label="Dashboard widgets"
          source="components/dashboard/widgets/"
          rule="The home screen shows balances and a points leaderboard as compact cards. Each row has the person's initials and name, never just a colour."
          stageClassName="space-y-3"
        >
          <FamilyBalancesWidget members={MEMBERS} balances={BALANCES} />
          <LeaderboardWidget members={MEMBERS} balances={BALANCES} />
        </Specimen>
        <Specimen
          label="Empty"
          source="components/empty-state.tsx"
          rule="With no rewards yet, say what a reward is and, for a parent, offer to add one. Children get the same message without the button."
        >
          <EmptyState
            variant="first-use"
            title="No rewards yet"
            description="Rewards are things points can buy, like a movie night."
            action={<Button size="sm">Add a reward</Button>}
          />
        </Specimen>
        <Specimen
          label="Manage: delete and retire"
          source="components/confirm-delete.tsx"
          rule="Retire hides a reward and can be undone, so it needs no confirmation. Delete can't be undone, so it asks and points to Retire as the gentler choice."
        >
          <div className="flex items-center justify-between gap-3 rounded-lg border p-3">
            <span className="flex items-center gap-2 text-sm">
              <span aria-hidden>🎬</span> Movie night <Badge variant="outline">100 pts</Badge>
            </span>
            <ConfirmDelete
              className="h-8 w-8"
              name="Movie night"
              title="Delete Movie night"
              description="This removes the reward from the list. To keep it for later, retire it instead. Deleting can't be undone."
              actionLabel="Delete reward"
              onConfirm={() => {}}
            />
          </div>
        </Specimen>
      </div>
    </Section>
  );
}

export function FamilyManagementSection() {
  return (
    <Section
      id="family-management"
      title="Family management"
      description="The household roster: who is in the family, their colour, what they avoid eating and whether they have a login. Everything else in the app attributes to these people."
    >
      <ScreenShots screen="family" title="Family" />
      <div className="grid gap-5 md:grid-cols-2">
        <Specimen
          label="Member avatar and dot"
          source="components/member-avatar.tsx, components/member-dot.tsx"
          isNew
          rule="A member is their colour plus their name or initials, together. The avatar shows the icon they picked or their initials. A dot is only ever used beside a name."
        >
          <ul className="space-y-3">
            {MEMBERS.map((member) => (
              <li key={member.id} className="flex items-center gap-3">
                <MemberAvatar name={member.name} avatarColor={member.avatarColor} />
                <span className="text-sm">{member.name}</span>
                <span className="ml-auto flex items-center gap-1.5 text-xs text-muted-foreground">
                  <MemberDot color={member.avatarColor} /> {member.name}
                </span>
              </li>
            ))}
          </ul>
        </Specimen>
        <Specimen
          label="Remove a member"
          source="components/confirm-delete.tsx"
          rule="Removing someone takes their avoidances and assignments with it, so the dialog names them and says so. People with a login are removed from Users, which only removes the login."
        >
          <div className="flex items-center gap-3 rounded-lg border p-3">
            <MemberAvatar name="Maya" icon="🦊" avatarColor={MAYA} />
            <span className="text-sm">Maya</span>
            <Badge variant="outline" className="ml-2">Kid</Badge>
            <ConfirmDelete
              className="ml-auto h-8 w-8"
              name="Maya"
              triggerLabel="Remove Maya"
              title="Remove Maya"
              description="This removes Maya from the family, with their avoidances and chore assignments. It can't be undone."
              actionLabel="Remove member"
              onConfirm={() => {}}
            />
          </div>
        </Specimen>
        <Specimen
          label="Users"
          source="app/(app)/users/users-table.tsx"
          rule="Logins are a table of name, username, role and linked family member, with Reset password and Delete as 40px icon buttons. Deleting a login never deletes the person."
        >
          <p className="text-sm text-muted-foreground">
            The Users page lists logins only. Kids without a login appear in Family but not here.
          </p>
        </Specimen>
        <Specimen
          label="Empty and phone"
          source="components/empty-state.tsx"
          rule="With no one on the roster, invite the first member. On a phone the member cards stack in one column and the edit dialog rises as a sheet."
        >
          <EmptyState variant="first-use" title="No family members yet" description="Add the first person to start planning for them." />
        </Specimen>
      </div>
    </Section>
  );
}

export function NotificationsSection() {
  return (
    <Section
      id="notifications"
      title="Notifications"
      description="The app tells people things in five places, each with one job. Pick by how long the message matters. The bell in the top bar, not shown here, lists what happened while one person was away, and they choose what they get."
    >
      <Toaster />
      <div className="grid gap-5 md:grid-cols-2">
        <Specimen
          label="Toast"
          source="components/ui/toast.tsx"
          rule="The result of something you just did: saved, couldn't save, payout recorded. It leaves after five seconds, so never use it for something you must act on."
        >
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => toast({ variant: "success", title: "Payout recorded" })}>
              Success
            </Button>
            <Button variant="outline" onClick={() => toast({ variant: "destructive", title: "Couldn't mark that chore done" })}>
              Error
            </Button>
          </div>
        </Specimen>
        <Specimen
          label="Alert"
          source="components/ui/alert.tsx"
          rule="A condition on the page that stays until it is fixed or dismissed, such as a failed sync or an expired link. Put it above the content it affects."
        >
          <Alert variant="warning" title="Calendar sync paused">
            Reconnect Google in Settings to see new events.
          </Alert>
        </Specimen>
        <Specimen
          label="Dashboard item"
          source="components/dashboard/widgets/upcoming-chores-widget.tsx"
          rule="Things worth a glance without asking, such as chores still due and balances. They are always there on the home screen, so the wall display is the notice board."
        >
          <p className="text-sm text-muted-foreground">Chores due today: Feed the cat, Dishes. Open chores.</p>
        </Specimen>
        <Specimen
          label="Empty state or badge"
          source="components/empty-state.tsx, components/ui/badge.tsx"
          rule="A section that has nothing says so in its own place, and a badge labels one item such as Kid or 100 pts. Neither interrupts."
        >
          <div className="flex items-center gap-3">
            <Badge variant="outline">100 pts</Badge>
            <span className="text-sm text-muted-foreground">No chores due today</span>
          </div>
        </Specimen>
      </div>
    </Section>
  );
}

export function ConfirmationFlowsSection() {
  return (
    <Section
      id="confirmation-flows"
      title="Confirmation flows"
      description="Ask before anything that can't be undone, and only then. Deleting a chore, reward, member or login uses an alert dialog. Spending points or cash asks for the PIN instead."
    >
      <div className="grid gap-5 md:grid-cols-2">
        <Specimen
          label="Delete"
          source="components/confirm-delete.tsx"
          isNew
          rule="Title names the thing (Delete Dishes). The description says what goes with it and that it can't be undone. The button says what it does (Delete chore) in the destructive style, and Cancel has focus first."
        >
          <ConfirmDelete
            name="Dishes"
            title="Delete Dishes"
            description="This removes the chore, its assignments and its history. It can't be undone."
            actionLabel="Delete chore"
            onConfirm={() => {}}
          />
        </Specimen>
        <Specimen
          label="Redeem or pay out"
          source="components/pin-pad.tsx"
          rule="Spending a balance is confirmed in a dialog that names the reward and cost, then asks for the PIN. A wrong PIN is an error toast and the dialog stays open."
        >
          <PinPadDemo />
        </Specimen>
        <Specimen
          label="Not confirmed"
          rule="Actions you can reverse don't ask: marking a chore done, retiring a reward, removing an avoidance. Confirming everything teaches people to tap through."
        >
          <p className="text-sm text-muted-foreground">Retire a reward, then restore it any time.</p>
        </Specimen>
        <Specimen
          label="What was checked"
          rule="Deleting a chore, reward, family member or login confirms. Deleting a recipe, list, calendar event or dashboard widget doesn't yet, and is tracked as follow-up work."
        >
          <p className="text-sm text-muted-foreground">Use ConfirmDelete for these when they are next changed.</p>
        </Specimen>
      </div>
    </Section>
  );
}
