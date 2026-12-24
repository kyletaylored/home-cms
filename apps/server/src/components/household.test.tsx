import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { ChoreCard, ChoreGroupHeader } from "./chore-card";
import { ConfirmDelete } from "./confirm-delete";
import { MemberAvatar } from "./member-avatar";
import { MemberBalanceCard } from "./member-balance-card";

describe("ChoreCard", () => {
  it("is a 96px tap target that is disabled once done", () => {
    const html = renderToStaticMarkup(
      <ChoreCard name="Dishes" icon={null} reward="5 pts" color="#336699" done onTap={() => {}} />,
    );
    expect(html).toContain("min-h-24");
    expect(html).toContain("disabled");
    expect(html).toContain("line-through");
    expect(html).toContain("Dishes");
  });

  it("renders a sibling Undo button with aria-describedby when done and onUndo is provided", () => {
    const html = renderToStaticMarkup(
      <ChoreCard
        name="Dishes"
        icon={null}
        reward="5 pts"
        color="#336699"
        done
        onTap={() => {}}
        onUndo={() => {}}
      />,
    );
    expect(html).toContain("disabled");
    expect(html).toContain("line-through");
    expect(html).toContain("Undo");
    expect(html).toContain("aria-describedby=");
  });
});

describe("ChoreGroupHeader", () => {
  it("shows the name and count beside the avatar", () => {
    const html = renderToStaticMarkup(<ChoreGroupHeader title="Sam" count={3} avatarColor="#336699" />);
    expect(html).toContain(">Sam<");
    expect(html).toContain(">3<");
    expect(html).toContain(">SA<");
  });
});

describe("MemberAvatar", () => {
  it("falls back to initials and is hidden from assistive tech", () => {
    const html = renderToStaticMarkup(<MemberAvatar name="Maya Lee" avatarColor={null} />);
    expect(html).toContain("ML");
    expect(html).toContain('aria-hidden="true"');
  });
});

describe("MemberBalanceCard", () => {
  it("shows progress only for kids with a next reward", () => {
    const kid = renderToStaticMarkup(
      <MemberBalanceCard name="Sam" isKid avatarColor={null} points={50} cash="$1.00" nextRewardCost={100} />,
    );
    expect(kid).toContain("Kid");
    expect(kid).toContain("50 / 100 pts to next reward");
    expect(kid).toContain('role="progressbar"');
    const parent = renderToStaticMarkup(
      <MemberBalanceCard name="Alex" isKid={false} avatarColor={null} points={0} cash="$0.00" nextRewardCost={100} />,
    );
    expect(parent).toContain("Parent");
    expect(parent).not.toContain("progressbar");
  });
});

describe("ConfirmDelete", () => {
  it("renders a trigger named for the thing it deletes", () => {
    const html = renderToStaticMarkup(
      <ConfirmDelete name="Dishes" title="Delete Dishes" description="x" actionLabel="Delete chore" onConfirm={() => {}} />,
    );
    expect(html).toContain("Delete Dishes");
  });

  it("renders a custom trigger when provided", () => {
    const html = renderToStaticMarkup(
      <ConfirmDelete
        name="profile photo"
        title="Remove profile photo"
        description="This can't be undone."
        actionLabel="Remove photo"
        onConfirm={() => {}}
        trigger={<button type="button">Remove photo</button>}
      />,
    );
    expect(html).toContain(">Remove photo<");
    expect(html).not.toContain("sr-only");
  });
});
