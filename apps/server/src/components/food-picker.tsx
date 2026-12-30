"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Check, Plus, TriangleAlert } from "lucide-react";
import {
  INGREDIENT_CATEGORIES,
  INGREDIENT_CATEGORY_LABELS,
  type AvoidanceSeverity,
  type CatalogItem,
  type IngredientCategory,
  type IngredientGroup,
} from "@home-cms/shared";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { SearchInput } from "@/components/ui/search-input";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { FilterChip } from "@/components/ui/filter-chip";
import { Alert } from "@/components/ui/alert";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";

export type FoodPickerSelectionItem =
  | { kind: "group"; id: string; name: string; severity: AvoidanceSeverity }
  | { kind: "catalog"; id: string; name: string; category: string; severity: AvoidanceSeverity };

const CATEGORY_ORDER: IngredientCategory[] = [
  "protein",
  "dairy",
  "fresh",
  "grain",
  "pantry",
  "spice",
  "staple",
  "other",
];

function keyFor(kind: "group" | "catalog", id: string): string {
  return `${kind}:${id}`;
}

export interface FoodPickerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /**
   * - `preferences`: multi-select groups & ingredients, each with `avoid` or `dislike`
   * - `ingredients`: multi-select catalog ingredients for a recipe (groups filter the list)
   * - `link`: single-select a group or ingredient to convert a legacy unmatched entry
   */
  mode: "preferences" | "ingredients" | "link";
  title: string;
  description?: string;
  /** Optional preloaded groups (still fetched fresh when opened if empty). */
  initialGroups?: IngredientGroup[];
  /** Existing selections for `preferences` mode so saved items show as chosen. */
  initialSelections?: FoodPickerSelectionItem[];
  /** Pre-fill the search box (e.g. legacy text to match when converting). */
  initialSearch?: string;
  /** Called in `preferences` mode on save. Return `false` to keep the dialog open. */
  onSavePreferences?: (items: FoodPickerSelectionItem[]) => Promise<boolean | void> | boolean | void;
  /** Called in `ingredients` mode on save. */
  onAddIngredients?: (items: CatalogItem[]) => void;
  /** Called in `link` mode when a single group or ingredient is chosen. Return `false` to keep the dialog open. */
  onLinkTarget?: (
    target: { kind: "group"; group: IngredientGroup } | { kind: "catalog"; item: CatalogItem },
  ) => Promise<boolean | void> | boolean | void;
  /** Whether the user can add missing foods to the catalog (family_manager+). */
  canAddToCatalog?: boolean;
}

export function FoodPicker(props: FoodPickerProps) {
  if (!props.open) return null;
  return <FoodPickerContent {...props} />;
}

function FoodPickerContent({
  open,
  onOpenChange,
  mode,
  title,
  description,
  initialGroups = [],
  initialSelections = [],
  initialSearch = "",
  onSavePreferences,
  onAddIngredients,
  onLinkTarget,
  canAddToCatalog = true,
}: FoodPickerProps) {
  const [groups, setGroups] = useState<IngredientGroup[]>(initialGroups);
  const [catalog, setCatalog] = useState<CatalogItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [search, setSearch] = useState(initialSearch);
  const [activeGroupFilter, setActiveGroupFilter] = useState<string | null>(null);

  // Selection maps
  const [prefSelection, setPrefSelection] = useState<Map<string, FoodPickerSelectionItem>>(() => {
    const next = new Map<string, FoodPickerSelectionItem>();
    for (const item of initialSelections) {
      next.set(keyFor(item.kind, item.id), item);
    }
    return next;
  });
  const [ingredientSelection, setIngredientSelection] = useState<Map<string, CatalogItem>>(
    () => new Map(),
  );
  const [saving, setSaving] = useState(false);

  // Add missing food inline panel
  const [showAddForm, setShowAddForm] = useState(false);
  const [newName, setNewName] = useState("");
  const [newCategory, setNewCategory] = useState<IngredientCategory>("other");
  const [newGroupIds, setNewGroupIds] = useState<string[]>([]);
  const [addingFood, setAddingFood] = useState(false);
  const [addError, setAddError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const [groupsRes, catalogRes] = await Promise.all([
        fetch("/api/ingredient-groups"),
        fetch("/api/catalog?limit=500"),
      ]);
      if (!groupsRes.ok || !catalogRes.ok) {
        setLoadError("Could not load the ingredient list. Try again.");
        return;
      }
      const [groupsJson, catalogJson] = await Promise.all([groupsRes.json(), catalogRes.json()]);
      setGroups(groupsJson.data ?? []);
      setCatalog(catalogJson.data ?? []);
    } catch {
      setLoadError("Could not reach the server. Try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [groupsRes, catalogRes] = await Promise.all([
          fetch("/api/ingredient-groups"),
          fetch("/api/catalog?limit=500"),
        ]);
        if (cancelled) return;
        if (!groupsRes.ok || !catalogRes.ok) {
          setLoadError("Could not load the ingredient list. Try again.");
          return;
        }
        const [groupsJson, catalogJson] = await Promise.all([groupsRes.json(), catalogRes.json()]);
        if (cancelled) return;
        setGroups(groupsJson.data ?? []);
        setCatalog(catalogJson.data ?? []);
      } catch {
        if (!cancelled) setLoadError("Could not reach the server. Try again.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const normalizedSearch = search.toLowerCase().trim();

  const filteredGroups = useMemo(() => {
    if (!normalizedSearch) return groups;
    return groups.filter(
      (g) => g.name.toLowerCase().includes(normalizedSearch) || g.slug.toLowerCase().includes(normalizedSearch),
    );
  }, [groups, normalizedSearch]);

  const allergenGroups = useMemo(() => filteredGroups.filter((g) => g.isAllergen === 1), [filteredGroups]);
  const otherGroups = useMemo(() => filteredGroups.filter((g) => g.isAllergen !== 1), [filteredGroups]);

  const filteredCatalogByCategory = useMemo(() => {
    const items = catalog.filter((item) => {
      if (normalizedSearch && !item.nameNormalized.includes(normalizedSearch)) return false;
      if (activeGroupFilter && !(item.groupIds ?? []).includes(activeGroupFilter)) return false;
      return true;
    });

    const grouped = new Map<string, CatalogItem[]>();
    for (const item of items) {
      const list = grouped.get(item.category) ?? [];
      list.push(item);
      grouped.set(item.category, list);
    }

    const ordered: Array<{ category: string; label: string; items: CatalogItem[] }> = [];
    for (const cat of CATEGORY_ORDER) {
      const list = grouped.get(cat);
      if (list && list.length > 0) {
        ordered.push({ category: cat, label: INGREDIENT_CATEGORY_LABELS[cat], items: list });
        grouped.delete(cat);
      }
    }
    for (const [cat, list] of grouped) {
      if (list.length > 0) ordered.push({ category: cat, label: cat, items: list });
    }
    return ordered;
  }, [catalog, normalizedSearch, activeGroupFilter]);

  const hasExactCatalogMatch = useMemo(() => {
    if (!normalizedSearch) return true;
    return catalog.some((item) => item.nameNormalized === normalizedSearch);
  }, [catalog, normalizedSearch]);

  function toggleGroupPref(group: IngredientGroup) {
    const key = keyFor("group", group.id);
    setPrefSelection((prev) => {
      const next = new Map(prev);
      if (next.has(key)) next.delete(key);
      else next.set(key, { kind: "group", id: group.id, name: group.name, severity: "avoid" });
      return next;
    });
  }

  function toggleCatalogPref(item: CatalogItem) {
    const key = keyFor("catalog", item.id);
    setPrefSelection((prev) => {
      const next = new Map(prev);
      if (next.has(key)) next.delete(key);
      else {
        next.set(key, {
          kind: "catalog",
          id: item.id,
          name: item.name,
          category: item.category,
          severity: "avoid",
        });
      }
      return next;
    });
  }

  function setSeverity(kind: "group" | "catalog", id: string, severity: AvoidanceSeverity) {
    const key = keyFor(kind, id);
    setPrefSelection((prev) => {
      const existing = prev.get(key);
      if (!existing) return prev;
      const next = new Map(prev);
      next.set(key, { ...existing, severity });
      return next;
    });
  }

  function toggleIngredient(item: CatalogItem) {
    setIngredientSelection((prev) => {
      const next = new Map(prev);
      if (next.has(item.id)) next.delete(item.id);
      else next.set(item.id, item);
      return next;
    });
  }

  function openAddMissingFood() {
    setNewName(search.trim());
    setAddError(null);
    setShowAddForm(true);
  }

  async function handleAddMissingFood() {
    const trimmed = newName.trim();
    if (!trimmed) {
      setAddError("Enter a food name");
      return;
    }
    setAddingFood(true);
    setAddError(null);
    try {
      const res = await fetch("/api/catalog", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: trimmed,
          category: newCategory,
          groupIds: newGroupIds,
        }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.data) {
        setAddError(json?.error?.message ?? "Could not add this food. Try again.");
        return;
      }
      const created = json.data as CatalogItem;
      setCatalog((prev) => {
        const exists = prev.some((i) => i.id === created.id);
        return exists ? prev.map((i) => (i.id === created.id ? created : i)) : [...prev, created];
      });
      // Re-fetch group counts from the server so existing items (200) don't double-count.
      void fetch("/api/ingredient-groups")
        .then((r) => (r.ok ? r.json() : null))
        .then((gJson) => {
          if (gJson?.data) setGroups(gJson.data);
        })
        .catch(() => {});

      if (mode === "preferences") {
        setPrefSelection((prev) => {
          const next = new Map(prev);
          next.set(keyFor("catalog", created.id), {
            kind: "catalog",
            id: created.id,
            name: created.name,
            category: created.category,
            severity: "avoid",
          });
          return next;
        });
      } else if (mode === "ingredients") {
        setIngredientSelection((prev) => {
          const next = new Map(prev);
          next.set(created.id, created);
          return next;
        });
      } else if (mode === "link" && onLinkTarget) {
        const ok = await onLinkTarget({ kind: "catalog", item: created });
        if (ok !== false) onOpenChange(false);
        return;
      }

      setShowAddForm(false);
      setNewName("");
      setNewGroupIds([]);
    } catch {
      setAddError("Could not reach the server. Try again.");
    } finally {
      setAddingFood(false);
    }
  }

  async function handleConfirm() {
    setSaving(true);
    try {
      if (mode === "preferences" && onSavePreferences) {
        const ok = await onSavePreferences([...prefSelection.values()]);
        if (ok !== false) onOpenChange(false);
      } else if (mode === "ingredients" && onAddIngredients) {
        onAddIngredients([...ingredientSelection.values()]);
        onOpenChange(false);
      }
    } finally {
      setSaving(false);
    }
  }

  function renderGroupRow(group: IngredientGroup) {
    const key = keyFor("group", group.id);
    const chosen = prefSelection.get(key);
    const isSelected = Boolean(chosen);

    if (mode === "link") {
      return (
        <button
          key={group.id}
          type="button"
          onClick={async () => {
            if (!onLinkTarget) return;
            setSaving(true);
            try {
              const ok = await onLinkTarget({ kind: "group", group });
              if (ok !== false) onOpenChange(false);
            } finally {
              setSaving(false);
            }
          }}
          disabled={saving}
          className="flex min-h-(--touch-target) w-full items-center justify-between gap-3 rounded-md border border-border bg-card px-3 py-2 text-left text-sm transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <span className="font-medium">{group.name}</span>
          <span className="text-xs text-muted-foreground tabular-nums">
            {group.ingredientCount ?? 0} foods
          </span>
        </button>
      );
    }

    return (
      <div
        key={group.id}
        className={cn(
          "flex flex-wrap items-center justify-between gap-2 rounded-md border px-3 py-2 transition-colors",
          isSelected ? "border-primary bg-primary-light/40" : "border-border bg-card",
        )}
      >
        <button
          type="button"
          aria-pressed={isSelected}
          onClick={() => toggleGroupPref(group)}
          className="flex min-h-(--touch-target) flex-1 items-center gap-2 text-left text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-sm"
        >
          <span
            className={cn(
              "flex h-5 w-5 shrink-0 items-center justify-center rounded-sm border",
              isSelected
                ? "border-primary bg-primary text-primary-foreground"
                : "border-input bg-background",
            )}
            aria-hidden
          >
            {isSelected && <Check className="h-3.5 w-3.5" />}
          </span>
          <span className="font-medium">{group.name}</span>
          <span className="text-xs text-muted-foreground tabular-nums">
            {group.ingredientCount ?? 0} foods
          </span>
        </button>

        {isSelected && chosen && (
          <div role="group" aria-label={`How to treat ${group.name}`} className="flex gap-1">
            <button
              type="button"
              aria-pressed={chosen.severity === "avoid"}
              onClick={() => setSeverity("group", group.id, "avoid")}
              className={cn(
                "min-h-(--touch-target) rounded-md border px-2.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                chosen.severity === "avoid"
                  ? "border-destructive text-destructive"
                  : "border-border text-muted-foreground hover:bg-secondary",
              )}
            >
              Avoid
            </button>
            <button
              type="button"
              aria-pressed={chosen.severity === "dislike"}
              onClick={() => setSeverity("group", group.id, "dislike")}
              className={cn(
                "min-h-(--touch-target) rounded-md border px-2.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                chosen.severity === "dislike"
                  ? "border-primary bg-secondary text-foreground"
                  : "border-border text-muted-foreground hover:bg-secondary",
              )}
            >
              Dislike
            </button>
          </div>
        )}
      </div>
    );
  }

  function renderCatalogRow(item: CatalogItem) {
    if (mode === "link") {
      return (
        <button
          key={item.id}
          type="button"
          onClick={async () => {
            if (!onLinkTarget) return;
            setSaving(true);
            try {
              const ok = await onLinkTarget({ kind: "catalog", item });
              if (ok !== false) onOpenChange(false);
            } finally {
              setSaving(false);
            }
          }}
          disabled={saving}
          className="flex min-h-(--touch-target) w-full items-center justify-between gap-3 rounded-md border border-border bg-card px-3 py-2 text-left text-sm transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <span>{item.name}</span>
          <div className="flex flex-wrap gap-1">
            {(item.groups ?? []).map((g) => (
              <Badge key={g.id} variant="outline">
                {g.name}
              </Badge>
            ))}
          </div>
        </button>
      );
    }

    if (mode === "ingredients") {
      const isSelected = ingredientSelection.has(item.id);
      return (
        <button
          key={item.id}
          type="button"
          aria-pressed={isSelected}
          onClick={() => toggleIngredient(item)}
          className={cn(
            "flex min-h-(--touch-target) w-full items-center justify-between gap-3 rounded-md border px-3 py-2 text-left text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
            isSelected ? "border-primary bg-primary-light/40" : "border-border bg-card hover:bg-secondary",
          )}
        >
          <span className="flex items-center gap-2">
            <span
              className={cn(
                "flex h-5 w-5 shrink-0 items-center justify-center rounded-sm border",
                isSelected
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-input bg-background",
              )}
              aria-hidden
            >
              {isSelected && <Check className="h-3.5 w-3.5" />}
            </span>
            <span>{item.name}</span>
          </span>
          {(item.groups ?? []).length > 0 && (
            <div className="flex flex-wrap gap-1">
              {(item.groups ?? []).map((g) => (
                <Badge key={g.id} variant="secondary">
                  {g.name}
                </Badge>
              ))}
            </div>
          )}
        </button>
      );
    }

    const key = keyFor("catalog", item.id);
    const chosen = prefSelection.get(key);
    const isSelected = Boolean(chosen);

    return (
      <div
        key={item.id}
        className={cn(
          "flex flex-wrap items-center justify-between gap-2 rounded-md border px-3 py-2 transition-colors",
          isSelected ? "border-primary bg-primary-light/40" : "border-border bg-card",
        )}
      >
        <button
          type="button"
          aria-pressed={isSelected}
          onClick={() => toggleCatalogPref(item)}
          className="flex min-h-(--touch-target) flex-1 items-center gap-2 text-left text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-sm"
        >
          <span
            className={cn(
              "flex h-5 w-5 shrink-0 items-center justify-center rounded-sm border",
              isSelected
                ? "border-primary bg-primary text-primary-foreground"
                : "border-input bg-background",
            )}
            aria-hidden
          >
            {isSelected && <Check className="h-3.5 w-3.5" />}
          </span>
          <span>{item.name}</span>
          {(item.groups ?? []).length > 0 && (
            <span className="text-xs text-muted-foreground">
              {(item.groups ?? []).map((g) => g.name).join(", ")}
            </span>
          )}
        </button>

        {isSelected && chosen && (
          <div role="group" aria-label={`How to treat ${item.name}`} className="flex gap-1">
            <button
              type="button"
              aria-pressed={chosen.severity === "avoid"}
              onClick={() => setSeverity("catalog", item.id, "avoid")}
              className={cn(
                "min-h-(--touch-target) rounded-md border px-2.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                chosen.severity === "avoid"
                  ? "border-destructive text-destructive"
                  : "border-border text-muted-foreground hover:bg-secondary",
              )}
            >
              Avoid
            </button>
            <button
              type="button"
              aria-pressed={chosen.severity === "dislike"}
              onClick={() => setSeverity("catalog", item.id, "dislike")}
              className={cn(
                "min-h-(--touch-target) rounded-md border px-2.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                chosen.severity === "dislike"
                  ? "border-primary bg-secondary text-foreground"
                  : "border-border text-muted-foreground hover:bg-secondary",
              )}
            >
              Dislike
            </button>
          </div>
        )}
      </div>
    );
  }

  const selectedCount =
    mode === "preferences" ? prefSelection.size : mode === "ingredients" ? ingredientSelection.size : 0;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex h-[85vh] flex-col sm:max-w-2xl" /* one height, so a search doesn't resize it */>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {description && <DialogDescription>{description}</DialogDescription>}
        </DialogHeader>

        <div className="flex items-center gap-2">
          <SearchInput
            value={search}
            onValueChange={setSearch}
            placeholder="Search groups or ingredients"
            aria-label="Search groups or ingredients"
            className="flex-1"
          />
          {canAddToCatalog && !showAddForm && (
            <Button type="button" variant="outline" size="sm" onClick={openAddMissingFood}>
              <Plus className="h-4 w-4" aria-hidden />
              Add food
            </Button>
          )}
        </div>

        {loadError && (
          <Alert variant="error">
            <div className="flex items-center justify-between gap-2">
              <span>{loadError}</span>
              <Button type="button" variant="outline" size="sm" onClick={() => void loadData()}>
                Try again
              </Button>
            </div>
          </Alert>
        )}

        {showAddForm && (
          <div className="space-y-3 rounded-lg border border-border bg-secondary/40 p-3">
            <p className="text-sm font-medium">Add a missing food to the shared list</p>
            {addError && <Alert variant="error">{addError}</Alert>}
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <label className="space-y-1 text-xs text-muted-foreground">
                Name
                <Input
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="For example, ghee"
                />
              </label>
              <label className="space-y-1 text-xs text-muted-foreground">
                Category
                <Select
                  value={newCategory}
                  onValueChange={(value) => setNewCategory(value as IngredientCategory)}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {INGREDIENT_CATEGORIES.map((cat) => (
                      <SelectItem key={cat} value={cat}>
                        {INGREDIENT_CATEGORY_LABELS[cat]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </label>
            </div>
            <div className="space-y-1">
              <p className="text-xs text-muted-foreground">Groups this food belongs to</p>
              <div className="flex flex-wrap gap-1.5">
                {groups.map((group) => {
                  const active = newGroupIds.includes(group.id);
                  return (
                    <FilterChip
                      key={group.id}
                      pressed={active}
                      onPressedChange={() =>
                        setNewGroupIds((prev) =>
                          prev.includes(group.id)
                            ? prev.filter((id) => id !== group.id)
                            : [...prev, group.id],
                        )
                      }
                    >
                      {group.name}
                    </FilterChip>
                  );
                })}
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="ghost" size="sm" onClick={() => setShowAddForm(false)}>
                Cancel
              </Button>
              <Button
                type="button"
                size="sm"
                loading={addingFood}
                onClick={() => void handleAddMissingFood()}
              >
                Save to list
              </Button>
            </div>
          </div>
        )}

        <div className="flex-1 space-y-5 overflow-y-auto pr-1" aria-busy={loading}>
          {loading && catalog.length === 0 && (
            <p className="text-sm text-muted-foreground">Loading ingredients...</p>
          )}

          {mode === "ingredients" && groups.length > 0 && (
            <section className="space-y-2" aria-label="Filter by group">
              <h3 className="text-sm font-medium text-muted-foreground">Filter by group</h3>
              <div className="flex flex-wrap gap-1.5">
                {groups.map((group) => (
                  <FilterChip
                    key={group.id}
                    pressed={activeGroupFilter === group.id}
                    onPressedChange={() =>
                      setActiveGroupFilter((current) => (current === group.id ? null : group.id))
                    }
                    count={group.ingredientCount}
                  >
                    {group.name}
                  </FilterChip>
                ))}
              </div>
            </section>
          )}

          {mode !== "ingredients" && allergenGroups.length > 0 && (
            <section className="space-y-2" aria-label="Common allergens">
              <h3 className="text-sm font-medium text-muted-foreground">Common allergens</h3>
              <p className="text-xs text-muted-foreground">
                Picking a group covers every food in it, including foods added later.
              </p>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {allergenGroups.map(renderGroupRow)}
              </div>
            </section>
          )}

          {mode !== "ingredients" && otherGroups.length > 0 && (
            <section className="space-y-2" aria-label="More food groups">
              <h3 className="text-sm font-medium text-muted-foreground">More groups</h3>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {otherGroups.map(renderGroupRow)}
              </div>
            </section>
          )}

          {filteredCatalogByCategory.length > 0 && (
            <section className="space-y-4" aria-label="Single ingredients">
              <h3 className="text-sm font-medium text-muted-foreground">Single ingredients</h3>
              {filteredCatalogByCategory.map(({ category, label, items }) => (
                <div key={category} className="space-y-2">
                  <h4 className="text-xs text-muted-foreground">{label}</h4>
                  <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                    {items.map(renderCatalogRow)}
                  </div>
                </div>
              ))}
            </section>
          )}

          {!loading &&
            filteredCatalogByCategory.length === 0 &&
            (mode === "ingredients" || filteredGroups.length === 0) && (
              <div className="flex flex-col items-start gap-2 rounded-lg border border-dashed border-border p-4 text-sm text-muted-foreground">
                <p className="flex items-center gap-2 text-foreground">
                  <TriangleAlert className="h-4 w-4 text-muted-foreground" aria-hidden />
                  No matches for &ldquo;{search.trim()}&rdquo;
                </p>
                <p>Try another spelling, or add it to the shared list.</p>
                {canAddToCatalog && !showAddForm && (
                  <Button type="button" variant="outline" size="sm" onClick={openAddMissingFood}>
                    <Plus className="h-4 w-4" aria-hidden />
                    Add &ldquo;{search.trim()}&rdquo; to list
                  </Button>
                )}
              </div>
            )}

          {!loading &&
            normalizedSearch &&
            !hasExactCatalogMatch &&
            filteredCatalogByCategory.length > 0 &&
            canAddToCatalog &&
            !showAddForm && (
              <Button type="button" variant="outline" size="sm" onClick={openAddMissingFood}>
                <Plus className="h-4 w-4" aria-hidden />
                Add &ldquo;{search.trim()}&rdquo; as a new food
              </Button>
            )}
        </div>

        <DialogFooter className="flex-row items-center justify-between gap-2 border-t border-border pt-3">
          {mode !== "link" ? (
            <span className="text-xs text-muted-foreground tabular-nums">
              {selectedCount} selected
            </span>
          ) : (
            <span className="text-xs text-muted-foreground">Choose one group or ingredient</span>
          )}
          <div className="flex gap-2">
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            {mode !== "link" && (
              <Button
                type="button"
                loading={saving}
                // A food still being added isn't selected yet, so saving now would leave it out.
                disabled={addingFood || (mode === "ingredients" && selectedCount === 0)}
                onClick={() => void handleConfirm()}
              >
                {mode === "preferences"
                  ? "Save choices"
                  : `Add ${selectedCount} ${selectedCount === 1 ? "ingredient" : "ingredients"}`}
              </Button>
            )}
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
