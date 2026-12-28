"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, KeyRound, LogOut } from "lucide-react";
import { ROLE_LABELS, ROLES, type Role } from "@home-cms/shared";
import { Input } from "@/components/ui/input";
import { ConfirmDelete } from "@/components/confirm-delete";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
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
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { useToast } from "@/components/ui/use-toast";

interface UserRow {
  id: string;
  name: string;
  username: string;
  email: string | null;
  role: string;
  familyMember: { id: string; name: string } | null;
}

const EMPTY_ADD_DRAFT = {
  name: "",
  username: "",
  password: "",
  role: "household_member" as Role,
  familyMemberId: "",
};

export function UsersTable({
  users,
  loginlessMembers,
  currentUserId,
}: {
  users: UserRow[];
  loginlessMembers: Array<{ id: string; name: string }>;
  currentUserId: string;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [adding, setAdding] = useState(false);
  const [addDraft, setAddDraft] = useState(EMPTY_ADD_DRAFT);
  const [resettingId, setResettingId] = useState<string | null>(null);
  const [newPassword, setNewPassword] = useState("");
  const [signingOut, setSigningOut] = useState<UserRow | null>(null);
  const [saving, setSaving] = useState(false);

  async function changeRole(userId: string, role: string) {
    const res = await fetch(`/api/users/${userId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ role }),
    });
    if (!res.ok) {
      const json = await res.json().catch(() => null);
      toast({ title: json?.error?.message ?? "Failed to change role", variant: "destructive" });
      return;
    }
    router.refresh();
  }

  async function removeUser(userId: string) {
    const res = await fetch(`/api/users/${userId}`, { method: "DELETE" });
    if (!res.ok) {
      const json = await res.json().catch(() => null);
      toast({ title: json?.error?.message ?? "Failed to delete user", variant: "destructive" });
      return;
    }
    router.refresh();
  }

  async function saveNewUser() {
    if (!addDraft.name.trim() || !addDraft.username.trim() || addDraft.password.length < 8) return;
    setSaving(true);
    const res = await fetch("/api/users", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: addDraft.name,
        username: addDraft.username,
        password: addDraft.password,
        role: addDraft.role,
        familyMemberId: addDraft.familyMemberId || undefined,
      }),
    });
    setSaving(false);
    if (!res.ok) {
      const json = await res.json().catch(() => null);
      toast({ title: json?.error?.message ?? "Failed to create user", variant: "destructive" });
      return;
    }
    setAdding(false);
    setAddDraft(EMPTY_ADD_DRAFT);
    router.refresh();
  }

  async function savePasswordReset() {
    if (!resettingId || newPassword.length < 8) return;
    setSaving(true);
    const res = await fetch(`/api/users/${resettingId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password: newPassword }),
    });
    setSaving(false);
    if (!res.ok) {
      toast({ title: "Failed to reset password", variant: "destructive" });
      return;
    }
    toast({ title: "Password reset" });
    setResettingId(null);
    setNewPassword("");
  }

  async function signOutEverywhere() {
    if (!signingOut) return;
    setSaving(true);
    const res = await fetch(`/api/users/${signingOut.id}/sign-out`, { method: "POST" }).catch(() => null);
    setSaving(false);
    if (!res?.ok) {
      toast({ title: `Couldn't sign ${signingOut.name} out`, variant: "destructive" });
      return;
    }
    toast({ title: `${signingOut.name} is being signed out`, description: "It can take up to an hour on each device" });
    setSigningOut(null);
  }

  return (
    <div className="space-y-4">
      <div className="overflow-x-auto rounded-xl border">
        <table className="w-full text-sm">
          <thead className="bg-muted/50 text-left text-xs font-medium text-muted-foreground">
            <tr>
              <th className="px-4 py-3">Name</th>
              <th className="px-4 py-3">Username</th>
              <th className="px-4 py-3">Role</th>
              <th className="px-4 py-3">Family member</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody>
            {users.map((user) => (
              <tr key={user.id} className="border-t">
                <td className="px-4 py-3">
                  {user.name}
                  {user.id === currentUserId && (
                    <Badge variant="outline" className="ml-2">
                      You
                    </Badge>
                  )}
                </td>
                <td className="px-4 py-3 text-muted-foreground">{user.username}</td>
                <td className="px-4 py-3">
                  <Select value={user.role} onValueChange={(value) => changeRole(user.id, value)}>
                    <SelectTrigger className="h-10 w-44">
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
                </td>
                <td className="px-4 py-3 text-muted-foreground">
                  {user.familyMember?.name ?? "—"}
                </td>
                <td className="px-4 py-3">
                  <div className="flex justify-end gap-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-10 w-10"
                      onClick={() => {
                        setResettingId(user.id);
                        setNewPassword("");
                      }}
                    >
                      <KeyRound className="h-4 w-4" />
                      <span className="sr-only">Reset password for {user.name}</span>
                    </Button>
                    <Button variant="ghost" size="icon" className="h-10 w-10" onClick={() => setSigningOut(user)}>
                      <LogOut className="h-4 w-4" />
                      <span className="sr-only">Sign {user.name} out everywhere</span>
                    </Button>
                    <ConfirmDelete
                      className="h-10 w-10"
                      name={user.name}
                      title={`Delete ${user.name}'s login`}
                      description={`${user.name} will no longer be able to sign in. Their family member stays on the roster. This can't be undone.`}
                      actionLabel="Delete login"
                      onConfirm={() => removeUser(user.id)}
                    />
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Button variant="outline" onClick={() => setAdding(true)}>
        <Plus className="h-4 w-4" />
        Add user
      </Button>

      <Dialog open={adding} onOpenChange={(open) => !open && setAdding(false)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add user</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <label className="block text-sm">
              Name
              <Input
                value={addDraft.name}
                onChange={(e) => setAddDraft((d) => ({ ...d, name: e.target.value }))}
              />
            </label>
            <label className="block text-sm">
              Username
              <Input
                value={addDraft.username}
                onChange={(e) => setAddDraft((d) => ({ ...d, username: e.target.value }))}
              />
            </label>
            <label className="block text-sm">
              Password
              <Input
                type="password"
                value={addDraft.password}
                onChange={(e) => setAddDraft((d) => ({ ...d, password: e.target.value }))}
              />
            </label>
            <label className="block text-sm">
              Role
              <Select
                value={addDraft.role}
                onValueChange={(value) => setAddDraft((d) => ({ ...d, role: value as Role }))}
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
            {loginlessMembers.length > 0 && (
              <label className="block text-sm">
                Link to existing family member (optional)
                <Select
                  value={addDraft.familyMemberId}
                  onValueChange={(value) => setAddDraft((d) => ({ ...d, familyMemberId: value }))}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Create a new family member" />
                  </SelectTrigger>
                  <SelectContent>
                    {loginlessMembers.map((member) => (
                      <SelectItem key={member.id} value={member.id}>
                        {member.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </label>
            )}
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setAdding(false)}>
              Cancel
            </Button>
            <Button
              onClick={saveNewUser}
              disabled={
                saving || !addDraft.name.trim() || !addDraft.username.trim() || addDraft.password.length < 8
              }
            >
              {saving ? "Creating..." : "Create user"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={signingOut !== null} onOpenChange={(open) => !open && setSigningOut(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Sign {signingOut?.name} out everywhere</DialogTitle>
            <DialogDescription>
              For a lost or handed-down device. Every phone, tablet and browser {signingOut?.name} uses will need the
              password again within an hour, and AI assistants they connected stop working. If someone else may know the password, reset it too.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setSigningOut(null)}>
              Cancel
            </Button>
            <Button onClick={signOutEverywhere} disabled={saving}>
              {saving ? "Signing out..." : "Sign out"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={resettingId !== null} onOpenChange={(open) => !open && setResettingId(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reset password</DialogTitle>
          </DialogHeader>
          <label className="block text-sm">
            New password
            <Input
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
            />
          </label>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setResettingId(null)}>
              Cancel
            </Button>
            <Button onClick={savePasswordReset} disabled={saving || newPassword.length < 8}>
              {saving ? "Saving..." : "Set password"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
