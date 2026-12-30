import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import type { Poll } from "@home-cms/shared";
import { PollCard } from "./poll-card";

vi.mock("@/components/ui/use-toast", () => ({ useToast: () => ({ toast: vi.fn() }) }));

const members = [
  { id: "sam", name: "Sam", avatarColor: "#336699" },
  { id: "jo", name: "Jo", avatarColor: "#996633" },
];
const open: Poll = {
  id: "p",
  question: "Dinner?",
  closesAt: "2026-07-15T18:00:00.000Z",
  open: true,
  createdByMemberId: null,
  createdAt: "2026-07-14T18:00:00.000Z",
  options: [
    { id: "a", label: "Pizza", votes: null, won: false },
    { id: "b", label: "Pasta", votes: null, won: false },
  ],
  voters: [{ memberId: "sam", voted: true }, { memberId: "jo", voted: false }],
  myOptionId: null,
};
const render = (poll: Poll, viewer: { memberId: string | null; onlySelf: boolean }) =>
  renderToStaticMarkup(<PollCard poll={poll} members={members} viewer={viewer} timeZone="America/Chicago" onChange={() => {}} onStale={() => {}} />);

describe("PollCard", () => {
  it("asks for a name first where nobody is signed in", () => {
    const html = render(open, { memberId: null, onlySelf: false });
    expect(html).toContain("Tap your name, then your choice.");
    expect(html.match(/aria-disabled="true"/g)).toHaveLength(2);
    expect(html).toContain("1 of 2 voted");
    expect(html).toContain("1:00"); // the household's time, not the server's
  });

  it("lets a signed-in person choose at once, and marks their vote", () => {
    const html = render({ ...open, myOptionId: "b" }, { memberId: "sam", onlySelf: false });
    expect(html).not.toContain('aria-disabled="true"');
    expect(html).toContain("You can change your vote until the poll ends.");
  });

  it("gives a child no other names to vote for", () => {
    const html = render(open, { memberId: "jo", onlySelf: true });
    expect(html).not.toContain("Who is voting?");
    expect(html).toContain("Tap your choice.");
    expect(render(open, { memberId: "kim", onlySelf: true })).toContain("This poll is for someone else.");
  });

  it("shows the counts and the winner once it has ended, or the tie", () => {
    const ended = (a: number, b: number): Poll => ({
      ...open,
      open: false,
      options: [{ id: "a", label: "Pizza", votes: a, won: a >= b }, { id: "b", label: "Pasta", votes: b, won: b >= a }],
    });
    const won = render(ended(1, 0), { memberId: null, onlySelf: false });
    expect(won).toContain("Winner");
    expect(won).toContain("1 vote<");
    expect(won).toContain("0 votes<");
    expect(render(ended(1, 1), { memberId: null, onlySelf: false }).match(/Tie/g)).toHaveLength(2);
  });
});
