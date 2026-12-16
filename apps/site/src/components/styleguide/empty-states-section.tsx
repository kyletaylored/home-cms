import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/empty-state";
import { Section, Specimen } from "./specimen";

export function EmptyStatesSection() {
  return (
    <Section
      id="empty-states"
      title="Empty states"
      description="Five reasons a section can be empty, each with its own icon and wording. Say what is empty and what to do next."
    >
      <div className="grid gap-6 md:grid-cols-2">
        <Specimen
          label='variant="first-use"'
          source="components/empty-state.tsx"
          rule="Nothing exists yet. Invite the first one with a single action."
        >
          <EmptyState
            variant="first-use"
            title="No chores yet"
            description="Add a chore and assign it to someone in the household."
            action={<Button variant="outline">Add a chore</Button>}
          />
        </Specimen>
        <Specimen
          label='variant="filtered"'
          source="components/empty-state.tsx"
          rule="Filters hide everything. Name the filter problem and offer to clear it."
        >
          <EmptyState
            variant="filtered"
            title="No recipes match"
            description="Try removing a filter or searching for something else."
            action={<Button variant="outline">Clear filters</Button>}
          />
        </Specimen>
        <Specimen
          label='variant="all-done"'
          source="components/empty-state.tsx"
          rule="Everything is complete. Calm, accent icon, no action needed."
        >
          <EmptyState variant="all-done" title="All chores done" description="Nothing left for today." />
        </Specimen>
        <Specimen
          label='variant="unavailable"'
          source="components/empty-state.tsx"
          rule="A feature is off or loading failed. Say which and offer a retry. Announced as an alert."
        >
          <EmptyState
            variant="unavailable"
            title="Calendar could not load"
            description="Check the connection to Google and try again."
            action={<Button variant="outline">Try again</Button>}
          />
        </Specimen>
        <Specimen
          label='variant="no-permission"'
          source="components/empty-state.tsx"
          rule="The user cannot do this. Say who can."
        >
          <EmptyState
            variant="no-permission"
            title="You can't change rewards"
            description="Ask a parent to add or edit rewards."
          />
        </Specimen>
      </div>
    </Section>
  );
}
