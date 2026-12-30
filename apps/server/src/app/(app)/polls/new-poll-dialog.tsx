"use client";

import { useEffect, useState } from "react";
import { BookOpen, Plus, X } from "lucide-react";
import { POLL_MAX_OPTIONS, type Poll, type Recipe } from "@home-cms/shared";
import { AvoidanceFlagList } from "@/components/avoidance-flag";
import type { PollMember } from "@/components/poll-card";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { FilterChip } from "@/components/ui/filter-chip";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { toInstant } from "@/lib/calendar/wallTime";
import { send } from "@/lib/send";

interface Choice {
  label: string;
  recipe?: Recipe;
}

export function NewPollDialog({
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
  const [options, setOptions] = useState<Choice[]>([{ label: "" }, { label: "" }]);
  const [voters, setVoters] = useState(() => new Set(members.map((member) => member.id)));
  const [closesAt, setClosesAt] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const filled = options.filter((option) => option.label.trim());

  /** In the first empty row, or a new one. */
  function addRecipe(recipe: Recipe) {
    setOptions((current) => {
      const at = current.findIndex((option) => !option.label.trim());
      const choice = { label: recipe.name, recipe };
      return at < 0 ? [...current, choice] : current.map((option, i) => (i === at ? choice : option));
    });
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    const result = await send<Poll>("/api/polls", "POST", {
      question,
      options: filled.map((option) => (option.recipe ? { recipeId: option.recipe.id } : option.label.trim())),
      memberIds: [...voters],
      ...(closesAt ? { closesAt: toInstant(closesAt, timeZone) } : {}),
    });
    setSaving(false);
    if ("problem" in result) setError(result.problem);
    else onCreated(result.data);
  }

  return (
    <Dialog open onOpenChange={(open) => !open && !saving && onClose()}>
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
                {option.recipe ? (
                  <div className="flex min-h-(--touch-target) min-w-0 flex-1 flex-col justify-center gap-1.5 py-1 text-sm">
                    <span className="inline-flex min-w-0 items-center gap-2">
                      <BookOpen className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
                      <span className="min-w-0 break-words">
                        <span className="sr-only">Choice {i + 1}, recipe: </span>
                        {option.label}
                      </span>
                    </span>
                    <AvoidanceFlagList flags={(option.recipe.avoidanceFlags ?? []).filter((flag) => voters.has(flag.memberId))} />
                  </div>
                ) : (
                  <Input
                    aria-label={`Choice ${i + 1}`}
                    className="min-h-(--touch-target)"
                    maxLength={100}
                    value={option.label}
                    onChange={(e) => setOptions((current) => current.map((o, at) => (at === i ? { label: e.target.value } : o)))}
                  />
                )}
                {(options.length > 2 || option.recipe) && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="min-h-(--touch-target) min-w-(--touch-target)"
                    onClick={() =>
                      setOptions((current) =>
                        current.length > 2 ? current.filter((_, at) => at !== i) : current.map((o, at) => (at === i ? { label: "" } : o)),
                      )
                    }
                  >
                    <X className="h-4 w-4" aria-hidden />
                    <span className="sr-only">Remove choice {i + 1}</span>
                  </Button>
                )}
              </div>
            ))}
            <div className="flex flex-wrap gap-2">
              {options.length < POLL_MAX_OPTIONS && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="min-h-(--touch-target)"
                  onClick={() => setOptions((current) => [...current, { label: "" }])}
                >
                  <Plus className="h-4 w-4" />
                  Add choice
                </Button>
              )}
              {filled.length < POLL_MAX_OPTIONS && (
                <AddRecipe chosen={options.flatMap((option) => option.recipe?.id ?? [])} onPick={addRecipe} />
              )}
            </div>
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
            <Button type="button" variant="ghost" className="min-h-(--touch-target)" disabled={saving} onClick={onClose}>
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

/** Searches the recipes in a list over the form, so the form keeps its height. */
function AddRecipe({ chosen, onPick }: { chosen: string[]; onPick: (recipe: Recipe) => void }) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [recipes, setRecipes] = useState<Recipe[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!open) return;
    let stale = false;
    const timer = setTimeout(async () => {
      const result = await send<{ items: Recipe[] }>(`/api/recipes?limit=20&search=${encodeURIComponent(search.trim())}`, "GET");
      if (stale) return;
      setFailed("problem" in result);
      if ("data" in result) setRecipes(result.data.items);
    }, 250);
    return () => {
      stale = true;
      clearTimeout(timer);
    };
  }, [open, search]);

  return (
    <Popover
      modal // or the list can't scroll inside the dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        setSearch("");
      }}
    >
      <PopoverTrigger asChild>
        <Button type="button" variant="outline" size="sm" className="min-h-(--touch-target)">
          <BookOpen className="h-4 w-4" />
          Add recipe
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" collisionPadding={16} aria-label="Add recipe" className="w-80 p-0">
        <Command shouldFilter={false} label="Search recipes">
          <CommandInput placeholder="Search recipes" value={search} onValueChange={setSearch} />
          <CommandList label="Recipes" className="h-56">
            {failed ? (
              <p className="px-3 py-6 text-center text-sm text-muted-foreground">Couldn&apos;t load the recipes</p>
            ) : (
              recipes && <CommandEmpty>No recipes found</CommandEmpty>
            )}
            {!failed && (
              <CommandGroup>
                {recipes
                  ?.filter((recipe) => !chosen.includes(recipe.id))
                  .map((recipe) => (
                    <CommandItem
                      key={recipe.id}
                      value={recipe.id}
                      onSelect={() => {
                        setOpen(false);
                        onPick(recipe);
                      }}
                    >
                      {recipe.name}
                    </CommandItem>
                  ))}
              </CommandGroup>
            )}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
