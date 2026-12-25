import type { ShoppingList } from "@home-cms/shared";

export interface SendShoppingCheckInput {
  weekStart: string;
  catalogId: string;
  checked: boolean;
}

export type SendShoppingCheck = (input: SendShoppingCheckInput) => Promise<boolean>;

interface InFlightEntry {
  name: string;
  sending: boolean;
  desired: boolean;
}

export function checkedMapFromList(list: ShoppingList): Record<string, boolean> {
  const map: Record<string, boolean> = {};
  for (const item of [...list.needToBuy, ...list.checkPantry]) {
    if (item.checked) map[item.name] = true;
  }
  return map;
}

/**
 * Coordinates optimistic shopping list toggles:
 * - Serializes and coalesces PUTs per catalogId so rapid taps never race out of order.
 * - Tracks last server-confirmed state separately so failures roll back to confirmed state.
 * - Preserves active in-flight toggles when a server prop refresh arrives for the same week.
 * - Falls back to a local-only toggle when an item has no catalogId.
 */
export class ShoppingCheckSync {
  private weekStart: string;
  private checked: Record<string, boolean>;
  private confirmed: Record<string, boolean>;
  private inFlight = new Map<string, InFlightEntry>();
  private disposed = false;

  private readonly sendCheck: SendShoppingCheck;
  private readonly onStateChange: (checked: Record<string, boolean>) => void;
  private readonly onError: () => void;

  constructor(options: {
    list: ShoppingList;
    sendCheck: SendShoppingCheck;
    onStateChange: (checked: Record<string, boolean>) => void;
    onError: () => void;
  }) {
    this.weekStart = options.list.weekStart;
    this.checked = checkedMapFromList(options.list);
    this.confirmed = { ...this.checked };
    this.sendCheck = options.sendCheck;
    this.onStateChange = options.onStateChange;
    this.onError = options.onError;
  }

  getChecked(): Record<string, boolean> {
    return { ...this.checked };
  }

  getConfirmed(): Record<string, boolean> {
    return { ...this.confirmed };
  }

  syncFromServer(list: ShoppingList): void {
    const serverChecked = checkedMapFromList(list);

    if (list.weekStart !== this.weekStart) {
      this.weekStart = list.weekStart;
      this.inFlight.clear();
      this.checked = serverChecked;
      this.confirmed = { ...serverChecked };
      this.emitState();
      return;
    }

    const activeNames = new Set<string>();
    for (const entry of this.inFlight.values()) {
      activeNames.add(entry.name);
    }

    const nextChecked: Record<string, boolean> = {};
    const nextConfirmed: Record<string, boolean> = {};

    for (const [name, value] of Object.entries(serverChecked)) {
      if (value) {
        nextChecked[name] = true;
        nextConfirmed[name] = true;
      }
    }

    for (const name of activeNames) {
      if (this.checked[name]) nextChecked[name] = true;
      else delete nextChecked[name];

      if (this.confirmed[name]) nextConfirmed[name] = true;
      else delete nextConfirmed[name];
    }

    this.checked = nextChecked;
    this.confirmed = nextConfirmed;
    this.emitState();
  }

  toggle(name: string, catalogId: string | undefined): void {
    const nextChecked = !this.checked[name];
    this.setCheckedValue(this.checked, name, nextChecked);
    this.emitState();

    // Items without a catalogId cannot be persisted via /api/shopping-list/checks; keep local state toggled.
    if (!catalogId) return;

    const existing = this.inFlight.get(catalogId);
    if (existing) {
      existing.name = name;
      existing.desired = nextChecked;
      return;
    }

    const entry: InFlightEntry = { name, sending: nextChecked, desired: nextChecked };
    this.inFlight.set(catalogId, entry);
    void this.flush(catalogId, entry);
  }

  dispose(): void {
    this.disposed = true;
  }

  private async flush(catalogId: string, entry: InFlightEntry): Promise<void> {
    const weekStart = this.weekStart;

    while (true) {
      const valueToSend = entry.sending;
      let ok = false;
      try {
        ok = await this.sendCheck({ weekStart, catalogId, checked: valueToSend });
      } catch {
        ok = false;
      }

      if (this.disposed || this.weekStart !== weekStart || this.inFlight.get(catalogId) !== entry) {
        return;
      }

      if (!ok) {
        const confirmedValue = Boolean(this.confirmed[entry.name]);
        const shouldNotify = entry.desired !== confirmedValue;
        this.inFlight.delete(catalogId);
        this.setCheckedValue(this.checked, entry.name, confirmedValue);
        this.emitState();
        if (shouldNotify) this.onError();
        return;
      }

      this.setCheckedValue(this.confirmed, entry.name, valueToSend);

      if (entry.desired !== valueToSend) {
        entry.sending = entry.desired;
        continue;
      }

      this.inFlight.delete(catalogId);
      return;
    }
  }

  private setCheckedValue(target: Record<string, boolean>, name: string, value: boolean): void {
    if (value) target[name] = true;
    else delete target[name];
  }

  private emitState(): void {
    if (!this.disposed) this.onStateChange({ ...this.checked });
  }
}
