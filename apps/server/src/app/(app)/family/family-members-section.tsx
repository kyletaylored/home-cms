"use client";

import { useEffect, useRef, useState } from "react";
import { Plus, Pencil, KeyRound } from "lucide-react";
import { DEFAULT_MEMBER_COLOR, type CatalogItem } from "@home-cms/shared";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { useToast } from "@/components/ui/use-toast";
import { IconPicker } from "@/components/ui/icon-picker";
import { ColorPicker } from "@/components/ui/color-picker";
import { MemberAvatar } from "@/components/member-avatar";
import { ConfirmDelete } from "@/components/confirm-delete";
import { cn } from "@/lib/utils";
import { useReliableRefresh } from "@/lib/use-reliable-refresh";

type Role = "admin" | "family_manager" | "household_member";
const ROLE_LABELS: Record<Role, string> = {
  admin: "Admin",
  family_manager: "Family manager",
  household_member: "Household member",
};

interface MemberWithAvoidances {
  id: string;
  name: string;
  isKid: number | null;
  avatarColor: string | null;
  icon: string | null;
  birthday: string | null;
  userId: string | null;
  avoidances: Array<{ id: string; avoidanceValue: string; severity: string }>;
}

type Draft = { name: string; icon: string; avatarColor: string; isKid: boolean; birthday: string };

const EMPTY_DRAFT: Draft = { name: "", icon: "", avatarColor: DEFAULT_MEMBER_COLOR, isKid: false, birthday: "" };

// MM-DD, no year — matches familyMembers.birthday's storage format. A
// plain two-select pair (rather than a native <input type="date">, which
// wants a full date including a year we deliberately don't store).
const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
] as const;

function daysInMonth(monthIndex: number): number {
  return new Date(Date.UTC(2024, monthIndex + 1, 0)).getUTCDate(); // 2024: leap year, so Feb gets 29
}

const EMPTY_LOGIN_DRAFT = { username: "", password: "", role: "household_member" as Role };

// Free-text avoidance input with catalog-backed suggestions — unlike a
// pick-one-item combobox, typing something not in the catalog (e.g. "dairy"
// to catch multiple matching ingredients) is still valid, since avoidance
// matching is a substring match against the catalog, not an exact-item
// reference (see apps/server/src/lib/recipes/filter-by-preferences.ts).
function AvoidanceInput({
  value,
  onChange,
  onSubmit,
}: {
  value: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
}) {
  const [results, setResults] = useState<CatalogItem[]>([]);
  const [open, setOpen] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    if (value.trim().length < 1) return;
    debounceRef.current = setTimeout(async () => {
      const res = await fetch(`/api/catalog?search=${encodeURIComponent(value)}&limit=6`);
      const json = await res.json().catch(() => null);
      setResults(json?.data ?? []);
    }, 250);
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [value]);

  // Derived rather than synced via effect — clearing the box should hide
  // stale results immediately, without waiting on a render->effect->setState
  // round trip.
  const visibleResults = value.trim().length < 1 ? [] : results;

  return (
    <div className="relative flex-1">
      <Input
        placeholder="Add avoidance"
        value={value}
        onChange={(e) => {
          onChange(e.target.value);
          setOpen(true);
        }}
        onFocus={() => visibleResults.length > 0 && setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            setOpen(false);
            onSubmit();
          }
        }}
        className="h-8"
      />
      {open && visibleResults.length > 0 && (
        <div className="absolute z-10 mt-1 max-h-48 w-full overflow-auto rounded-md border bg-popover text-popover-foreground shadow-md">
          {visibleResults.map((item) => (
            <button
              key={item.id}
              type="button"
              className="block min-h-(--touch-target) w-full px-3 py-1.5 text-left text-sm hover:bg-accent hover:text-accent-foreground"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                onChange(item.name);
                setOpen(false);
              }}
            >
              {item.name} <span className="text-xs text-muted-foreground">({item.category})</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function FamilyMembersSection({
  members,
  canManageLogins = false,
}: {
  members: MemberWithAvoidances[];
  canManageLogins?: boolean;
}) {
  const refresh = useReliableRefresh(members);
  const { toast } = useToast();
  const [avoidanceDrafts, setAvoidanceDrafts] = useState<Record<string, string>>({});
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<Draft>(EMPTY_DRAFT);
  const [adding, setAdding] = useState(false);
  const [saving, setSaving] = useState(false);
  const [grantingLoginId, setGrantingLoginId] = useState<string | null>(null);
  const [loginDraft, setLoginDraft] = useState(EMPTY_LOGIN_DRAFT);

  const editingMember = members.find((m) => m.id === editingId) ?? null;

  function openAdd() {
    setEditDraft(EMPTY_DRAFT);
    setAdding(true);
  }

  function openEdit(member: MemberWithAvoidances) {
    setEditDraft({
      name: member.name,
      icon: member.icon ?? "",
      avatarColor: member.avatarColor ?? DEFAULT_MEMBER_COLOR,
      isKid: member.isKid === 1,
      birthday: member.birthday ?? "",
    });
    setEditingId(member.id);
  }

  function closeDialog() {
    setAdding(false);
    setEditingId(null);
  }

  async function saveAdd() {
    if (!editDraft.name.trim()) return;
    setSaving(true);
    const res = await fetch("/api/family-members", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: editDraft.name,
        isKid: editDraft.isKid ? 1 : 0,
        avatarColor: editDraft.avatarColor,
        icon: editDraft.icon || undefined,
        birthday: editDraft.birthday || null,
      }),
    });
    setSaving(false);
    if (!res.ok) {
      toast({ title: "Failed to add family member", variant: "destructive" });
      return;
    }
    closeDialog();
    refresh();
  }

  async function saveEdit() {
    if (!editingId || !editDraft.name.trim()) return;
    setSaving(true);
    const res = await fetch(`/api/family-members/${editingId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: editDraft.name,
        icon: editDraft.icon || undefined,
        avatarColor: editDraft.avatarColor,
        isKid: editDraft.isKid ? 1 : 0,
        birthday: editDraft.birthday || null,
      }),
    });
    setSaving(false);
    if (!res.ok) {
      toast({ title: "Failed to save family member", variant: "destructive" });
      return;
    }
    closeDialog();
    refresh();
  }

  async function removeMember(id: string) {
    const res = await fetch(`/api/family-members/${id}`, { method: "DELETE" });
    if (!res.ok) {
      toast({ title: "Failed to remove member", variant: "destructive" });
      return;
    }
    refresh();
  }

  async function addAvoidance(memberId: string) {
    const value = avoidanceDrafts[memberId]?.trim();
    if (!value) return;
    const res = await fetch(`/api/family-members/${memberId}/avoidances`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ avoidanceValue: value, severity: "avoid" }),
    });
    if (!res.ok) {
      toast({ title: "Failed to add avoidance", variant: "destructive" });
      return;
    }
    setAvoidanceDrafts((d) => ({ ...d, [memberId]: "" }));
    refresh();
  }

  async function removeAvoidance(memberId: string, avoidanceId: string) {
    const res = await fetch(`/api/family-members/${memberId}/avoidances/${avoidanceId}`, { method: "DELETE" });
    if (!res.ok) {
      toast({ title: "Failed to remove avoidance", variant: "destructive" });
      return;
    }
    refresh();
  }

  async function saveGrantLogin() {
    if (!grantingLoginId || !loginDraft.username.trim() || loginDraft.password.length < 8) return;
    const member = members.find((m) => m.id === grantingLoginId);
    if (!member) return;
    setSaving(true);
    const res = await fetch("/api/users", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: member.name,
        username: loginDraft.username,
        password: loginDraft.password,
        role: loginDraft.role,
        familyMemberId: member.id,
      }),
    });
    setSaving(false);
    if (!res.ok) {
      const json = await res.json().catch(() => null);
      toast({ title: json?.error?.message ?? "Failed to create login", variant: "destructive" });
      return;
    }
    setGrantingLoginId(null);
    setLoginDraft(EMPTY_LOGIN_DRAFT);
    refresh();
  }

  const dialogOpen = adding || editingId !== null;
  const grantingLoginMember = members.find((m) => m.id === grantingLoginId) ?? null;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {members.map((member) => (
          <Card key={member.id}>
            <CardHeader className="flex-row items-start justify-between space-y-0 pb-2">
              <div className="flex items-center gap-3">
                <MemberAvatar name={member.name} icon={member.icon} avatarColor={member.avatarColor} />
                <div>
                  <CardTitle className="text-base">{member.name}</CardTitle>
                  {(member.isKid === 1 || member.userId) && (
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {[member.isKid === 1 ? "Kid" : null, member.userId ? "Has login" : null]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                  )}
                </div>
              </div>
              <div className="flex gap-1">
                {canManageLogins && !member.userId && (
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8"
                    onClick={() => {
                      setGrantingLoginId(member.id);
                      setLoginDraft(EMPTY_LOGIN_DRAFT);
                    }}
                  >
                    <KeyRound className="h-4 w-4" />
                    <span className="sr-only">Give {member.name} a login</span>
                  </Button>
                )}
                <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => openEdit(member)}>
                  <Pencil className="h-4 w-4" />
                  <span className="sr-only">Edit {member.name}</span>
                </Button>
                <ConfirmDelete
                  className="h-8 w-8"
                  name={member.name}
                  triggerLabel={`Remove ${member.name}`}
                  title={`Remove ${member.name}`}
                  description={`This removes ${member.name} from the family, with their avoidances, chore assignments and everything else attached to them. It can't be undone.`}
                  actionLabel="Remove member"
                  onConfirm={() => removeMember(member.id)}
                />
              </div>
            </CardHeader>
            <CardContent className="space-y-2">
              <ul className="flex flex-wrap gap-1">
                {member.avoidances.map((avoidance) => (
                  <li
                    key={avoidance.id}
                    className={cn(
                      "flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs",
                      avoidance.severity === "avoid"
                        ? "border-destructive/30 text-destructive"
                        : "border-border text-muted-foreground",
                    )}
                  >
                    {avoidance.avoidanceValue}
                    <button
                      type="button"
                      className="min-h-(--touch-target) min-w-(--touch-target) rounded-sm px-0.5 hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      onClick={() => removeAvoidance(member.id, avoidance.id)}
                      aria-label={`Remove ${avoidance.avoidanceValue} avoidance for ${member.name}`}
                    >
                      ×
                    </button>
                  </li>
                ))}
                {member.avoidances.length === 0 && (
                  <li className="text-xs text-muted-foreground">No avoidances</li>
                )}
              </ul>
              <div className="flex gap-2">
                <AvoidanceInput
                  value={avoidanceDrafts[member.id] ?? ""}
                  onChange={(value) => setAvoidanceDrafts((d) => ({ ...d, [member.id]: value }))}
                  onSubmit={() => addAvoidance(member.id)}
                />
                <Button size="sm" variant="outline" onClick={() => addAvoidance(member.id)}>
                  Add
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}

        <button
          type="button"
          onClick={openAdd}
          className="flex min-h-44 flex-col items-center justify-center gap-2 rounded-xl border border-dashed text-sm text-muted-foreground hover:border-primary hover:text-primary"
        >
          <Plus className="h-6 w-6" />
          Add family member
        </button>
      </div>

      <Dialog open={dialogOpen} onOpenChange={(open) => !open && closeDialog()}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{adding ? "Add family member" : `Edit ${editingMember?.name ?? ""}`}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <label className="block text-sm">
              Name
              <Input
                value={editDraft.name}
                onChange={(e) => setEditDraft((d) => ({ ...d, name: e.target.value }))}
              />
            </label>
            <div className="flex items-end gap-3">
              <label className="text-sm">
                Icon
                <IconPicker
                  value={editDraft.icon || null}
                  onChange={(icon) => setEditDraft((d) => ({ ...d, icon }))}
                />
              </label>
              <label className="text-sm">
                Color
                <ColorPicker
                  value={editDraft.avatarColor}
                  onChange={(avatarColor) => setEditDraft((d) => ({ ...d, avatarColor }))}
                />
              </label>
              <label className="flex min-h-(--touch-target) min-w-(--touch-target) items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={editDraft.isKid}
                  onChange={(e) => setEditDraft((d) => ({ ...d, isKid: e.target.checked }))}
                />
                Kid
              </label>
            </div>
            <label className="block text-sm">
              Birthday (powers the dashboard birthdays widget)
              <div className="mt-1 flex gap-2">
                <Select
                  value={editDraft.birthday ? editDraft.birthday.slice(0, 2) : ""}
                  onValueChange={(month) => {
                    const day = editDraft.birthday ? editDraft.birthday.slice(3, 5) : "01";
                    setEditDraft((d) => ({ ...d, birthday: `${month}-${day}` }));
                  }}
                >
                  <SelectTrigger className="w-40">
                    <SelectValue placeholder="Month" />
                  </SelectTrigger>
                  <SelectContent>
                    {MONTHS.map((label, i) => (
                      <SelectItem key={label} value={String(i + 1).padStart(2, "0")}>
                        {label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Select
                  value={editDraft.birthday ? editDraft.birthday.slice(3, 5) : ""}
                  onValueChange={(day) => {
                    const month = editDraft.birthday ? editDraft.birthday.slice(0, 2) : "01";
                    setEditDraft((d) => ({ ...d, birthday: `${month}-${day}` }));
                  }}
                >
                  <SelectTrigger className="w-24">
                    <SelectValue placeholder="Day" />
                  </SelectTrigger>
                  <SelectContent>
                    {Array.from(
                      { length: daysInMonth(editDraft.birthday ? Number(editDraft.birthday.slice(0, 2)) - 1 : 0) },
                      (_, i) => String(i + 1).padStart(2, "0"),
                    ).map((day) => (
                      <SelectItem key={day} value={day}>
                        {day}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {editDraft.birthday && (
                  <Button variant="ghost" size="sm" onClick={() => setEditDraft((d) => ({ ...d, birthday: "" }))}>
                    Clear
                  </Button>
                )}
              </div>
            </label>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={closeDialog}>
              Cancel
            </Button>
            <Button onClick={adding ? saveAdd : saveEdit} disabled={saving || !editDraft.name.trim()}>
              {saving ? "Saving..." : "Save"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {canManageLogins && (
        <Dialog open={grantingLoginId !== null} onOpenChange={(open) => !open && setGrantingLoginId(null)}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Give {grantingLoginMember?.name ?? ""} a login</DialogTitle>
            </DialogHeader>
            <div className="space-y-3">
              <label className="block text-sm">
                Username
                <Input
                  value={loginDraft.username}
                  onChange={(e) => setLoginDraft((d) => ({ ...d, username: e.target.value }))}
                />
              </label>
              <label className="block text-sm">
                Password
                <Input
                  type="password"
                  value={loginDraft.password}
                  onChange={(e) => setLoginDraft((d) => ({ ...d, password: e.target.value }))}
                />
              </label>
              <label className="block text-sm">
                Role
                <Select
                  value={loginDraft.role}
                  onValueChange={(value) => setLoginDraft((d) => ({ ...d, role: value as Role }))}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {(Object.keys(ROLE_LABELS) as Role[]).map((role) => (
                      <SelectItem key={role} value={role}>
                        {ROLE_LABELS[role]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </label>
            </div>
            <DialogFooter>
              <Button variant="ghost" onClick={() => setGrantingLoginId(null)}>
                Cancel
              </Button>
              <Button
                onClick={saveGrantLogin}
                disabled={saving || !loginDraft.username.trim() || loginDraft.password.length < 8}
              >
                {saving ? "Creating..." : "Create login"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
