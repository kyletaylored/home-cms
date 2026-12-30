"use client";

import { useRef, useState } from "react";
import { Eye, EyeOff, Images, Plus } from "lucide-react";
import { PHOTO_LIMIT, type Photo } from "@home-cms/shared";
import { ConfirmDelete } from "@/components/confirm-delete";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/use-toast";
import { shrinkPhoto } from "@/lib/photos/shrink";
import { cn } from "@/lib/utils";

async function send<T>(url: string, init: RequestInit): Promise<{ data: T } | { problem: string }> {
  const res = await fetch(url, init).catch(() => null);
  const answer = await res?.json().catch(() => null);
  return res?.ok && answer ? { data: answer.data } : { problem: answer?.error?.message ?? "Couldn't reach the server. Try again" };
}

export function PhotosView({
  photos: serverPhotos,
  memberNames,
  myMemberId,
  canManage,
  timeZone,
}: {
  photos: Photo[];
  memberNames: Record<string, string>;
  myMemberId: string | null;
  canManage: boolean;
  timeZone: string;
}) {
  const { toast } = useToast();
  const input = useRef<HTMLInputElement>(null);
  const [photos, setPhotos] = useState(serverPhotos);
  const [seen, setSeen] = useState(serverPhotos);
  const [adding, setAdding] = useState<{ done: number; total: number } | null>(null);
  const [problems, setProblems] = useState<string[]>([]);
  if (serverPhotos !== seen) {
    setSeen(serverPhotos);
    // One that arrives in the middle of adding is already old.
    if (!adding) setPhotos(serverPhotos);
  }

  async function add(files: File[]) {
    if (files.length === 0) return;
    const failed: string[] = [];
    setProblems([]);
    // One at a time: a phone can't hold many full-size photos in memory.
    for (const [done, file] of files.entries()) {
      setAdding({ done, total: files.length });
      const image = await shrinkPhoto(file);
      if (!image) {
        failed.push(`${file.name}: this browser can't read it. Save it as a JPEG first`);
        continue;
      }
      const body = new FormData();
      body.set("image", image, "photo.jpg");
      if (file.lastModified) body.set("takenAt", new Date(file.lastModified).toISOString());
      const result = await send<Photo>("/api/photos", { method: "POST", body });
      if ("problem" in result) failed.push(`${file.name}: ${result.problem}`);
      else setPhotos((current) => [result.data, ...current]);
    }
    setAdding(null);
    setProblems(failed);
    const added = files.length - failed.length;
    if (added > 0) toast({ title: added === 1 ? "Photo added" : `${added} photos added` });
  }

  async function setHidden(photo: Photo, hidden: boolean) {
    const result = await send<Photo>(`/api/photos/${photo.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ hidden }),
    });
    if ("problem" in result) return void toast({ title: result.problem, variant: "destructive" });
    setPhotos((current) => current.map((other) => (other.id === photo.id ? result.data : other)));
  }

  async function remove(photo: Photo) {
    const result = await send(`/api/photos/${photo.id}`, { method: "DELETE" });
    if ("problem" in result) return void toast({ title: result.problem, variant: "destructive" });
    setPhotos((current) => current.filter((other) => other.id !== photo.id));
  }

  const addButton = (
    <Button onClick={() => input.current?.click()} loading={adding !== null} disabled={photos.length >= PHOTO_LIMIT}>
      <Plus className="h-4 w-4" />
      {adding ? `Adding ${adding.done + 1} of ${adding.total}` : "Add photos"}
    </Button>
  );

  return (
    <>
      <PageHeader
        title="Photos"
        description="They show on the kitchen screen when nobody is using it"
        parent={{ href: "/family", label: "Family" }}
        actions={photos.length > 0 && addButton}
      />
      <input
        ref={input}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        aria-label="Photos to add"
        onChange={(event) => {
          const files = [...(event.target.files ?? [])];
          event.target.value = ""; // so the same photo can be picked again
          void add(files);
        }}
      />
      <div className="space-y-6">
        {problems.length > 0 && (
          <Alert
            variant="error"
            title={problems.length === 1 ? "Couldn't add a photo" : `Couldn't add ${problems.length} photos`}
            dismissible
            onDismiss={() => setProblems([])}
          >
            <ul className="space-y-1">
              {problems.slice(0, 5).map((problem, i) => (
                <li key={i} className="break-words">
                  {problem}
                </li>
              ))}
              {problems.length > 5 && <li>And {problems.length - 5} more</li>}
            </ul>
          </Alert>
        )}
        {photos.length === 0 ? (
          <EmptyState
            icon={Images}
            title="No photos yet"
            description="Add some from this device. On a phone you can pick them from your camera roll"
            action={addButton}
          />
        ) : (
          <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-6">
            {photos.map((photo) => {
              const day = new Date(photo.takenAt ?? photo.createdAt).toLocaleDateString("en-US", {
                year: "numeric",
                month: "short",
                day: "numeric",
                timeZone,
              });
              const by = photo.addedByMemberId && memberNames[photo.addedByMemberId];
              const name = `the photo from ${day}`;
              return (
                <li key={photo.id} data-testid="photo" className="min-w-0">
                  <div className="relative aspect-square overflow-hidden rounded-lg border bg-secondary">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={`/api/photos/${photo.id}/image`}
                      alt={`Photo from ${day}${by ? `, added by ${by}` : ""}`}
                      loading="lazy"
                      className={cn("h-full w-full object-cover", photo.hidden && "opacity-40")}
                    />
                    {photo.hidden && (
                      <Badge variant="secondary" className="absolute left-2 top-2">
                        Hidden
                      </Badge>
                    )}
                  </div>
                  <div className="mt-1 flex items-center justify-between gap-1">
                    <p className="min-w-0 text-sm">
                      <span className="block truncate">{day}</span>
                      {by && <span className="block truncate text-muted-foreground">{by}</span>}
                    </p>
                    {(canManage || (myMemberId !== null && photo.addedByMemberId === myMemberId)) && (
                      <div className="flex shrink-0">
                        <Button variant="ghost" size="icon" onClick={() => setHidden(photo, !photo.hidden)}>
                          {photo.hidden ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
                          <span className="sr-only">{`${photo.hidden ? "Show" : "Hide"} ${name}`}</span>
                        </Button>
                        <ConfirmDelete
                          name={name}
                          title="Delete this photo?"
                          description="This deletes it from Home CMS. It can't be undone."
                          actionLabel="Delete photo"
                          onConfirm={() => remove(photo)}
                        />
                      </div>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </>
  );
}
