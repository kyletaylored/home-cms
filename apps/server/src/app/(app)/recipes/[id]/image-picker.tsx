"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { PexelsPhoto } from "@home-cms/shared";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/use-toast";

export function ImagePicker({ recipeId, recipeName }: { recipeId: string; recipeName: string }) {
  const router = useRouter();
  const { toast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);
  // Defaults to the recipe's own name — the most likely useful search term —
  // but stays editable since not every stock photo search benefits from the
  // exact recipe title (e.g. a very specific or branded name).
  const [query, setQuery] = useState(recipeName);
  const [results, setResults] = useState<PexelsPhoto[]>([]);
  const [searching, setSearching] = useState(false);
  const [open, setOpen] = useState(false);

  async function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    if (!query.trim()) return;
    setSearching(true);
    const res = await fetch(`/api/images/search?query=${encodeURIComponent(query)}`);
    const json = await res.json();
    setSearching(false);
    if (!res.ok) {
      toast({
        title: json?.error?.message ?? "Image search isn't configured",
        variant: "destructive",
      });
      return;
    }
    setResults(json.data ?? []);
  }

  async function selectPhoto(photo: PexelsPhoto) {
    const res = await fetch(`/api/recipes/${recipeId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ imageUrl: photo.url }),
    });
    if (!res.ok) {
      toast({ title: "Failed to set recipe image", variant: "destructive" });
      return;
    }
    setOpen(false);
    setResults([]);
    router.refresh();
  }

  async function handleUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const formData = new FormData();
    formData.set("image", file);
    const res = await fetch(`/api/recipes/${recipeId}/image`, { method: "POST", body: formData });
    if (!res.ok) {
      const json = await res.json().catch(() => null);
      toast({ title: json?.error?.message ?? "Upload failed", variant: "destructive" });
      return;
    }
    setOpen(false);
    router.refresh();
  }

  if (!open) {
    return (
      <Button variant="outline" size="sm" onClick={() => setOpen(true)}>
        Change photo
      </Button>
    );
  }

  return (
    <div className="space-y-3 rounded-md border p-3">
      <form onSubmit={handleSearch} className="flex gap-2">
        <Input
          placeholder="Search stock photos"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="h-8 text-sm"
        />
        <Button type="submit" size="sm" disabled={searching}>
          {searching ? "Searching..." : "Search"}
        </Button>
      </form>

      {results.length > 0 && (
        <div className="grid grid-cols-4 gap-2">
          {results.map((photo) => (
            <button
              key={photo.id}
              type="button"
              onClick={() => selectPhoto(photo)}
              className="overflow-hidden rounded-md border hover:ring-2 hover:ring-primary"
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- external Pexels thumbnails, not a local/optimizable asset */}
              <img src={photo.thumbnail} alt={`Photo by ${photo.photographer}`} className="h-16 w-full object-cover" />
            </button>
          ))}
        </div>
      )}

      <div className="flex items-center gap-2 border-t pt-3 text-sm">
        <span className="text-muted-foreground">or upload your own:</span>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={handleUpload}
          className="text-xs"
        />
      </div>

      <Button variant="ghost" size="sm" onClick={() => setOpen(false)}>
        Cancel
      </Button>
    </div>
  );
}
