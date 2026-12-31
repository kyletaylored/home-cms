"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ListPlus } from "lucide-react";
import type { StarterPackKind, StarterPacksResult } from "@home-cms/shared";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { useToast } from "@/components/ui/use-toast";
import { StarterPackPicker, toPackRequest, type PackSelection } from "@/components/starter-pack-picker";

/** "Add a pack": the button and dialog that add whole sets of chores, rewards, lists or recipes. */
export function StarterPacksDialog({
  kind,
  existingNames,
  onAdded,
}: {
  kind: StarterPackKind;
  existingNames: string[];
  /** Leave out where the page loads its data on the server: it is asked for again. */
  onAdded?: () => void | Promise<void>;
}) {
  const { toast } = useToast();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [selection, setSelection] = useState<PackSelection>({});
  const [saving, setSaving] = useState(false);
  // One list pack makes one list, however many entries are on it.
  const count = kind === "lists" ? Object.keys(selection).length : Object.values(selection).flat().length;

  function change(next: boolean) {
    setOpen(next);
    if (!next) setSelection({});
  }

  async function add() {
    setSaving(true);
    try {
      const res = await fetch("/api/starter-packs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(toPackRequest(selection)),
      }).catch(() => null);
      if (!res?.ok) {
        toast({ title: `Failed to add ${kind}`, variant: "destructive" });
        return;
      }
      const { data } = (await res.json()) as { data: StarterPacksResult };
      change(false);
      const added = data[kind];
      toast({
        title: added === 0 ? "You already had all of these" : `Added ${added} ${added === 1 ? kind.slice(0, -1) : kind}`,
      });
      if (onAdded) await onAdded();
      else router.refresh();
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={change}>
      <DialogTrigger asChild>
        <Button variant="outline" size="lg">
          <ListPlus className="h-4 w-4" />
          Add a pack
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Add a pack</DialogTitle>
          <DialogDescription>Ready-made {kind}. You can change or delete anything afterwards.</DialogDescription>
        </DialogHeader>
        <StarterPackPicker kind={kind} value={selection} onChange={setSelection} existingNames={existingNames} />
        <DialogFooter>
          <Button variant="ghost" onClick={() => change(false)}>
            Cancel
          </Button>
          <Button onClick={add} disabled={saving || count === 0}>
            {saving ? "Adding..." : count === 0 ? "Add" : `Add ${count} ${count === 1 ? kind.slice(0, -1) : kind}`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
