"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Camera } from "lucide-react";
import { ConfirmDelete } from "@/components/confirm-delete";
import { UserAvatar } from "@/components/user-avatar";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/use-toast";

export function AvatarUpload({
  name,
  src,
  hasCustomPhoto,
}: {
  name: string;
  src?: string;
  hasCustomPhoto: boolean;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setUploading(true);
    const formData = new FormData();
    formData.set("image", file);
    const res = await fetch("/api/profile/avatar", { method: "POST", body: formData });
    setUploading(false);

    if (!res.ok) {
      const json = await res.json().catch(() => null);
      toast({ title: json?.error?.message ?? "Upload failed", variant: "destructive" });
      return;
    }
    toast({ title: "Profile photo updated" });
    router.refresh();
  }

  async function handleRemove() {
    const res = await fetch("/api/profile/avatar", { method: "DELETE" });
    if (!res.ok) {
      toast({ title: "Failed to remove photo", variant: "destructive" });
      return;
    }
    toast({ title: "Profile photo removed" });
    router.refresh();
  }

  return (
    <div className="flex items-center gap-4">
      <div className="relative w-fit">
        <UserAvatar name={name} src={src} size="xl" />
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={uploading}
          className="absolute -bottom-1 -right-1 inline-flex h-9 w-9 min-h-(--touch-target) min-w-(--touch-target) items-center justify-center rounded-full border-2 border-background bg-primary text-primary-foreground shadow-sm disabled:opacity-50"
        >
          <Camera className="h-4 w-4" />
          <span className="sr-only">Change photo</span>
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="hidden"
          onChange={handleFileChange}
        />
      </div>
      <div className="space-y-1">
        <p className="text-xs text-muted-foreground">
          {hasCustomPhoto
            ? "Custom photo"
            : "Using your Gravatar (based on your email), or initials if none is set."}
        </p>
        {hasCustomPhoto && (
          <ConfirmDelete
            name="profile photo"
            title="Remove profile photo"
            description="This deletes your uploaded photo and switches back to your Gravatar or initials. It can't be undone."
            actionLabel="Remove photo"
            onConfirm={handleRemove}
            trigger={
              <Button type="button" variant="ghost" size="sm" className="h-9 px-2 text-xs">
                Remove photo
              </Button>
            }
          />
        )}
      </div>
    </div>
  );
}
