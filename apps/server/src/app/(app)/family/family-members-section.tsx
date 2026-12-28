"use client";

import { useEffect, useState } from "react";
import { Plus, Pencil, KeyRound, TriangleAlert, X } from "lucide-react";
import {
  DEFAULT_MEMBER_COLOR,
  ROLE_LABELS,
  ROLES,
  type Avoidance,
  type CatalogItem,
  type IngredientGroup,
  type Role,
} from "@home-cms/shared";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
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
import { ImageUpload, type ImageUploadStatus } from "@/components/ui/image-upload";
import { Switch } from "@/components/ui/switch";
import { MemberAvatar } from "@/components/member-avatar";
import { ConfirmDelete } from "@/components/confirm-delete";
import { FoodPicker, type FoodPickerSelectionItem } from "@/components/food-picker";
import { cn } from "@/lib/utils";
import { useReliableRefresh } from "@/lib/use-reliable-refresh";

interface MemberWithAvoidances {
  id: string;
  name: string;
  isKid: number | null;
  avatarColor: string | null;
  icon: string | null;
  avatarUrl: string | null;
  birthday: string | null;
  userId: string | null;
  avoidances: Avoidance[];
}

type AvatarMode = "icon" | "photo";
type Draft = {
  name: string;
  icon: string;
  avatarColor: string;
  avatarUrl: string | null;
  isKid: boolean;
  birthday: string;
};

const EMPTY_DRAFT: Draft = {
  name: "",
  icon: "",
  avatarColor: DEFAULT_MEMBER_COLOR,
  avatarUrl: null,
  isKid: false,
  birthday: "",
};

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

export function FamilyMembersSection({
  members,
  ingredientGroups = [],
  canManage = true,
  canManageLogins = false,
}: {
  members: MemberWithAvoidances[];
  ingredientGroups?: IngredientGroup[];
  canManage?: boolean;
  canManageLogins?: boolean;
}) {
  const refresh = useReliableRefresh(members);
  const { toast } = useToast();
  const [pickerMemberId, setPickerMemberId] = useState<string | null>(null);
  const [linkingAvoidance, setLinkingAvoidance] = useState<{
    memberId: string;
    memberName: string;
    avoidance: Avoidance;
  } | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<Draft>(EMPTY_DRAFT);
  const [adding, setAdding] = useState(false);
  const [saving, setSaving] = useState(false);
  const [avatarMode, setAvatarMode] = useState<AvatarMode>("icon");
  const [avatarUploadStatus, setAvatarUploadStatus] = useState<ImageUploadStatus>("idle");
  const [avatarUploadError, setAvatarUploadError] = useState<string | null>(null);
  const [pendingAvatarFile, setPendingAvatarFile] = useState<File | null>(null);
  const [pendingAvatarPreview, setPendingAvatarPreview] = useState<string | null>(null);
  const [grantingLogin, setGrantingLogin] = useState<{ id: string; name: string } | null>(null);
  const [loginAfterAdd, setLoginAfterAdd] = useState(false);
  const [loginDraft, setLoginDraft] = useState(EMPTY_LOGIN_DRAFT);

  const editingMember = members.find((m) => m.id === editingId) ?? null;

  useEffect(() => {
    return () => {
      if (pendingAvatarPreview) URL.revokeObjectURL(pendingAvatarPreview);
    };
  }, [pendingAvatarPreview]);

  function clearPendingAvatar() {
    if (pendingAvatarPreview) URL.revokeObjectURL(pendingAvatarPreview);
    setPendingAvatarPreview(null);
    setPendingAvatarFile(null);
  }

  function openAdd() {
    clearPendingAvatar();
    setEditDraft(EMPTY_DRAFT);
    setLoginAfterAdd(false);
    setAvatarMode("icon");
    setAvatarUploadStatus("idle");
    setAvatarUploadError(null);
    setAdding(true);
  }

  function openEdit(member: MemberWithAvoidances) {
    clearPendingAvatar();
    setEditDraft({
      name: member.name,
      icon: member.icon ?? "",
      avatarColor: member.avatarColor ?? DEFAULT_MEMBER_COLOR,
      avatarUrl: member.avatarUrl ?? null,
      isKid: member.isKid === 1,
      birthday: member.birthday ?? "",
    });
    setAvatarMode(member.avatarUrl ? "photo" : "icon");
    setAvatarUploadStatus("idle");
    setAvatarUploadError(null);
    setEditingId(member.id);
  }

  function openGrantLogin(member: { id: string; name: string }, isKid: boolean) {
    setLoginDraft({ ...EMPTY_LOGIN_DRAFT, role: isKid ? "child" : "household_member" });
    setGrantingLogin({ id: member.id, name: member.name });
  }

  function closeDialog() {
    clearPendingAvatar();
    setAvatarUploadStatus("idle");
    setAvatarUploadError(null);
    setAdding(false);
    setEditingId(null);
  }

  async function uploadAvatarFile(memberId: string, file: File): Promise<string | null> {
    const formData = new FormData();
    formData.append("image", file);
    setAvatarUploadStatus("uploading");
    setAvatarUploadError(null);
    let res: Response;
    try {
      res = await fetch(`/api/family-members/${memberId}/avatar`, {
        method: "POST",
        body: formData,
      });
    } catch {
      const message = "Couldn't upload photo. Check your connection and try again.";
      setAvatarUploadStatus("error");
      setAvatarUploadError(message);
      return null;
    }
    if (!res.ok) {
      const json = await res.json().catch(() => null);
      const message = json?.error?.message ?? "Couldn't upload photo. Try again.";
      setAvatarUploadStatus("error");
      setAvatarUploadError(message);
      return null;
    }
    const json = await res.json().catch(() => null);
    setAvatarUploadStatus("idle");
    return json?.data?.avatarUrl ?? null;
  }

  async function handleSelectAvatar(file: File) {
    if (editingId) {
      const newUrl = await uploadAvatarFile(editingId, file);
      if (newUrl) {
        setEditDraft((d) => ({ ...d, avatarUrl: newUrl }));
        toast({ title: "Photo updated" });
        refresh();
      }
      return;
    }
    clearPendingAvatar();
    setAvatarUploadStatus("idle");
    setAvatarUploadError(null);
    setPendingAvatarFile(file);
    setPendingAvatarPreview(URL.createObjectURL(file));
  }

  async function handleRemoveAvatar() {
    if (editingId) {
      setAvatarUploadStatus("uploading");
      setAvatarUploadError(null);
      const res = await fetch(`/api/family-members/${editingId}/avatar`, { method: "DELETE" });
      if (!res.ok) {
        setAvatarUploadStatus("error");
        setAvatarUploadError("Couldn't remove photo. Try again.");
        return;
      }
      setAvatarUploadStatus("idle");
      setEditDraft((d) => ({ ...d, avatarUrl: null }));
      toast({ title: "Photo removed" });
      refresh();
      return;
    }
    clearPendingAvatar();
    setAvatarUploadStatus("idle");
    setAvatarUploadError(null);
  }

  async function saveAdd() {
    if (!editDraft.name.trim()) return;
    setSaving(true);
    try {
      const res = await fetch("/api/family-members", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: editDraft.name,
          isKid: editDraft.isKid ? 1 : 0,
          avatarColor: editDraft.avatarColor,
          icon: editDraft.icon.trim() || undefined,
          birthday: editDraft.birthday || null,
        }),
      });
      if (!res.ok) {
        toast({ title: "Failed to add family member", variant: "destructive" });
        return;
      }
      const created = await res.json().catch(() => null);
      const createdId = created?.data?.id as string | undefined;
      if (avatarMode === "photo" && pendingAvatarFile && createdId) {
        const uploaded = await uploadAvatarFile(createdId, pendingAvatarFile);
        if (!uploaded) {
          toast({ title: "Member added, but photo upload failed", variant: "destructive" });
        }
      } else if (avatarMode === "icon" && pendingAvatarFile) {
        clearPendingAvatar();
      }
      closeDialog();
      refresh();
      if (loginAfterAdd && createdId) openGrantLogin({ id: createdId, name: editDraft.name.trim() }, editDraft.isKid);
    } catch {
      toast({ title: "Failed to add family member", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  }

  async function saveEdit() {
    if (!editingId || !editDraft.name.trim()) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/family-members/${editingId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: editDraft.name,
          icon: editDraft.icon.trim(),
          avatarColor: editDraft.avatarColor,
          isKid: editDraft.isKid ? 1 : 0,
          birthday: editDraft.birthday || null,
        }),
      });
      if (!res.ok) {
        toast({ title: "Failed to save family member", variant: "destructive" });
        return;
      }
      if (avatarMode === "icon" && editDraft.avatarUrl) {
        try {
          const deleteRes = await fetch(`/api/family-members/${editingId}/avatar`, {
            method: "DELETE",
          });
          if (!deleteRes.ok) {
            toast({ title: "Member saved, but couldn't remove photo", variant: "destructive" });
          } else {
            setEditDraft((d) => ({ ...d, avatarUrl: null }));
          }
        } catch {
          toast({ title: "Member saved, but couldn't remove photo", variant: "destructive" });
        }
      }
      closeDialog();
      refresh();
    } catch {
      toast({ title: "Failed to save family member", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  }

  async function removeMember(id: string) {
    const res = await fetch(`/api/family-members/${id}`, { method: "DELETE" });
    if (!res.ok) {
      const body = res.status === 409 ? await res.json().catch(() => null) : null;
      toast({ title: "Failed to remove member", description: body?.error?.message, variant: "destructive" });
      return;
    }
    refresh();
  }

  async function saveAvoidancePreferences(
    member: MemberWithAvoidances,
    selected: FoodPickerSelectionItem[],
  ): Promise<boolean> {
    const selectedKeys = new Set(selected.map((s) => `${s.kind}:${s.id}`));
    const existingLinked = member.avoidances.filter((a) => a.groupId || a.catalogId);
    const toRemove = existingLinked.filter((a) => {
      const key = a.groupId ? `group:${a.groupId}` : `catalog:${a.catalogId}`;
      return !selectedKeys.has(key);
    });

    if (selected.length > 0) {
      const res = await fetch(`/api/family-members/${member.id}/avoidances/bulk`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: selected.map((item) => ({
            ...(item.kind === "group" ? { groupId: item.id } : { catalogId: item.id }),
            severity: item.severity,
          })),
        }),
      });
      if (!res.ok) {
        toast({ title: "Failed to save food preferences", variant: "destructive" });
        return false;
      }
    }

    for (const removed of toRemove) {
      const res = await fetch(`/api/family-members/${member.id}/avoidances/${removed.id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        toast({ title: "Failed to remove food preference", variant: "destructive" });
        return false;
      }
    }

    refresh();
    return true;
  }

  async function linkLegacyAvoidance(
    memberId: string,
    avoidanceId: string,
    target: { kind: "group"; group: IngredientGroup } | { kind: "catalog"; item: CatalogItem },
  ): Promise<boolean> {
    const res = await fetch(`/api/family-members/${memberId}/avoidances/${avoidanceId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(
        target.kind === "group" ? { groupId: target.group.id } : { catalogId: target.item.id },
      ),
    });
    if (!res.ok) {
      toast({ title: "Failed to link food preference", variant: "destructive" });
      return false;
    }
    refresh();
    return true;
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
    if (!grantingLogin || !loginDraft.username.trim() || loginDraft.password.length < 8) return;
    const member = grantingLogin;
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
    setGrantingLogin(null);
    setLoginDraft(EMPTY_LOGIN_DRAFT);
    refresh();
  }

  const dialogOpen = adding || editingId !== null;
  const pickerMember = members.find((m) => m.id === pickerMemberId) ?? null;
  const pickerInitialSelections: FoodPickerSelectionItem[] = (pickerMember?.avoidances ?? [])
    .filter((a) => a.groupId || a.catalogId)
    .map((a) =>
      a.groupId
        ? {
            kind: "group" as const,
            id: a.groupId,
            name: a.avoidanceValue,
            severity: a.severity,
          }
        : {
            kind: "catalog" as const,
            id: a.catalogId!,
            name: a.avoidanceValue,
            category: "other",
            severity: a.severity,
          },
    );

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {members.map((member) => (
          <Card key={member.id}>
            <CardHeader className="flex-row flex-wrap items-start justify-between gap-2 space-y-0 pb-2">
              <div className="flex max-w-full items-center gap-3">
                <MemberAvatar
                  name={member.name}
                  icon={member.icon}
                  avatarColor={member.avatarColor}
                  avatarUrl={member.avatarUrl}
                />
                <div className="min-w-0">
                  <CardTitle className="text-base wrap-anywhere">{member.name}</CardTitle>
                  {(member.isKid === 1 || member.userId) && (
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {[member.isKid === 1 ? "Kid" : null, member.userId ? "Has login" : null]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                  )}
                </div>
              </div>
              <div className="ml-auto flex shrink-0 gap-1">
                {canManageLogins && !member.userId && (
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8"
                    onClick={() => openGrantLogin(member, member.isKid === 1)}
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
            <CardContent className="space-y-3">
              {(() => {
                const linkedAvoidances = member.avoidances.filter((a) => !a.needsReview && (a.groupId || a.catalogId));
                const unmatchedAvoidances = member.avoidances.filter((a) => a.needsReview || (!a.groupId && !a.catalogId));

                return (
                  <>
                    <ul className="flex flex-wrap gap-1.5">
                      {linkedAvoidances.map((avoidance) => (
                        <li
                          key={avoidance.id}
                          className={cn(
                            "flex items-center gap-1 rounded-sm border px-2 py-0.5 text-xs",
                            avoidance.severity === "avoid"
                              ? "border-destructive/30 text-destructive"
                              : "border-border text-muted-foreground",
                          )}
                          title={`${avoidance.severity === "avoid" ? "Avoid" : "Dislike"}${avoidance.groupId ? " (group)" : ""}`}
                        >
                          <span>
                            {avoidance.avoidanceValue}
                            {avoidance.severity === "dislike" ? " (dislike)" : ""}
                          </span>
                          {avoidance.groupId && (
                            <span className="text-muted-foreground">· group</span>
                          )}
                          {canManage && (
                            <button
                              type="button"
                              className="inline-flex min-h-(--touch-target) min-w-(--touch-target) items-center justify-center rounded-sm hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                              onClick={() => removeAvoidance(member.id, avoidance.id)}
                              aria-label={`Remove ${avoidance.avoidanceValue} avoidance for ${member.name}`}
                            >
                              <X className="h-3 w-3" aria-hidden />
                            </button>
                          )}
                        </li>
                      ))}
                      {member.avoidances.length === 0 && (
                        <li className="text-xs text-muted-foreground">No foods noted</li>
                      )}
                    </ul>

                    {unmatchedAvoidances.length > 0 && (
                      <div className="space-y-1.5 rounded-md border border-border bg-secondary/40 p-2">
                        <p className="flex items-center gap-1.5 text-xs font-medium text-foreground">
                          <TriangleAlert className="h-3.5 w-3.5 shrink-0" aria-hidden />
                          Needs review
                        </p>
                        <ul className="space-y-1">
                          {unmatchedAvoidances.map((avoidance) => (
                            <li key={avoidance.id} className="flex flex-wrap items-center justify-between gap-2 text-xs">
                              <span className="flex items-center gap-1.5">
                                <Badge variant={avoidance.severity === "avoid" ? "destructive" : "outline"}>
                                  {avoidance.avoidanceValue}
                                </Badge>
                                <span className="text-muted-foreground">Not linked</span>
                              </span>
                              {canManage && (
                                <div className="flex items-center gap-1">
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant="outline"
                                    onClick={() =>
                                      setLinkingAvoidance({
                                        memberId: member.id,
                                        memberName: member.name,
                                        avoidance,
                                      })
                                    }
                                  >
                                    Link
                                  </Button>
                                  <button
                                    type="button"
                                    className="inline-flex min-h-(--touch-target) min-w-(--touch-target) items-center justify-center rounded-sm text-muted-foreground hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                                    onClick={() => removeAvoidance(member.id, avoidance.id)}
                                    aria-label={`Remove ${avoidance.avoidanceValue} avoidance for ${member.name}`}
                                  >
                                    <X className="h-3.5 w-3.5" aria-hidden />
                                  </button>
                                </div>
                              )}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {canManage && (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="w-full"
                        onClick={() => setPickerMemberId(member.id)}
                      >
                        <Plus className="h-4 w-4" aria-hidden />
                        Pick foods
                      </Button>
                    )}
                  </>
                );
              })()}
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
          <div className="space-y-4">
            <div className="flex items-center gap-4">
              <MemberAvatar
                name={editDraft.name || "?"}
                icon={editDraft.icon || null}
                avatarColor={editDraft.avatarColor}
                avatarUrl={avatarMode === "photo" ? (pendingAvatarPreview ?? editDraft.avatarUrl) : null}
                className="h-14 w-14 text-xl"
              />
              <div className="min-w-0 flex-1 space-y-2">
                <div className="flex w-fit gap-1 rounded-md bg-secondary p-1" role="group" aria-label="Avatar style">
                  {(
                    [
                      ["icon", "Icon"],
                      ["photo", "Photo"],
                    ] as const
                  ).map(([mode, label]) => (
                    <button
                      key={mode}
                      type="button"
                      aria-pressed={avatarMode === mode}
                      onClick={() => setAvatarMode(mode)}
                      className={cn(
                        "min-h-(--touch-target) min-w-(--touch-target) rounded-sm px-3 py-1 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
                        avatarMode === mode
                          ? "bg-card text-foreground shadow-sm"
                          : "text-muted-foreground hover:text-foreground",
                      )}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <p className="text-xs text-muted-foreground">
                  {avatarMode === "photo"
                    ? "JPEG, PNG or WebP up to 5 MB"
                    : "Choose an emoji or leave blank for initials"}
                </p>
              </div>
            </div>

            {avatarMode === "icon" ? (
              <div className="space-y-1.5">
                <span className="block text-sm">Icon</span>
                <IconPicker
                  value={editDraft.icon || null}
                  onChange={(icon) => setEditDraft((d) => ({ ...d, icon }))}
                />
              </div>
            ) : (
              <div className="space-y-1.5">
                <span className="block text-sm">Photo</span>
                <ImageUpload
                  value={pendingAvatarPreview ?? editDraft.avatarUrl}
                  onSelect={handleSelectAvatar}
                  onRemove={handleRemoveAvatar}
                  status={avatarUploadStatus}
                  error={avatarUploadError}
                  shape="round"
                  label="Photo"
                  alt={editDraft.name ? `${editDraft.name} avatar` : "Member avatar"}
                />
              </div>
            )}

            <label className="block space-y-1.5 text-sm">
              <span>Name</span>
              <Input
                value={editDraft.name}
                onChange={(e) => setEditDraft((d) => ({ ...d, name: e.target.value }))}
                placeholder="Member name"
              />
            </label>

            <div className="space-y-1.5">
              <span className="block text-sm">Color</span>
              <ColorPicker
                inline
                value={editDraft.avatarColor}
                onChange={(avatarColor) => setEditDraft((d) => ({ ...d, avatarColor }))}
              />
            </div>

            <div className="flex items-center justify-between gap-4 rounded-md border border-border bg-secondary/40 px-3 py-2.5">
              <label htmlFor="member-is-kid" className="cursor-pointer space-y-0.5">
                <span className="block text-sm font-medium text-foreground">Kid</span>
                <span className="block text-xs text-muted-foreground">
                  Shows in kids&apos; chore board and rewards
                </span>
              </label>
              <Switch
                id="member-is-kid"
                checked={editDraft.isKid}
                onCheckedChange={(checked) => setEditDraft((d) => ({ ...d, isKid: checked }))}
              />
            </div>

            {adding && canManageLogins && (
              <div className="flex items-center justify-between gap-4 rounded-md border border-border bg-secondary/40 px-3 py-2.5">
                <label htmlFor="member-login" className="cursor-pointer space-y-0.5">
                  <span className="block text-sm font-medium text-foreground">Give them a login</span>
                  <span className="block text-xs text-muted-foreground">
                    For their own phone or tablet. You set it up next
                  </span>
                </label>
                <Switch id="member-login" checked={loginAfterAdd} onCheckedChange={setLoginAfterAdd} />
              </div>
            )}

            <label className="block space-y-1.5 text-sm">
              <span>Birthday (optional)</span>
              <div className="flex gap-2">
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

      {pickerMember && (
        <FoodPicker
          open={Boolean(pickerMember)}
          onOpenChange={(open) => !open && setPickerMemberId(null)}
          mode="preferences"
          title={`Food preferences for ${pickerMember.name}`}
          description="Pick whole groups first, or single ingredients. Choose avoid or dislike for each."
          initialGroups={ingredientGroups}
          initialSelections={pickerInitialSelections}
          canAddToCatalog={canManage}
          onSavePreferences={(items) => saveAvoidancePreferences(pickerMember, items)}
        />
      )}

      {linkingAvoidance && (
        <FoodPicker
          open={Boolean(linkingAvoidance)}
          onOpenChange={(open) => !open && setLinkingAvoidance(null)}
          mode="link"
          title={`Link “${linkingAvoidance.avoidance.avoidanceValue}” for ${linkingAvoidance.memberName}`}
          description="Choose the matching group or ingredient from the shared list."
          initialGroups={ingredientGroups}
          initialSearch={linkingAvoidance.avoidance.avoidanceValue}
          canAddToCatalog={canManage}
          onLinkTarget={(target) =>
            linkLegacyAvoidance(linkingAvoidance.memberId, linkingAvoidance.avoidance.id, target)
          }
        />
      )}

      {canManageLogins && (
        <Dialog open={grantingLogin !== null} onOpenChange={(open) => !open && setGrantingLogin(null)}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Give {grantingLogin?.name ?? ""} a login</DialogTitle>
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
                    {ROLES.map((role) => (
                      <SelectItem key={role} value={role}>
                        {ROLE_LABELS[role]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </label>
              {loginDraft.role === "child" && (
                <p className="text-sm text-muted-foreground">
                  Sees the calendar, recipes, chores, rewards and lists. Can tick off their own chores and add to lists.
                  No email needed.
                </p>
              )}
            </div>
            <DialogFooter>
              <Button variant="ghost" onClick={() => setGrantingLogin(null)}>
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
