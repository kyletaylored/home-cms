import { useCallback, useState } from "react";

interface History<T> {
  past: T[];
  present: T;
  future: T[];
}

/** A value with undo and redo. Setting a value that is the same as the current one, by `same`, adds no step. */
export function useHistory<T>(initial: T, same: (a: T, b: T) => boolean) {
  const [history, setHistory] = useState<History<T>>({ past: [], present: initial, future: [] });

  const set = useCallback(
    (update: (current: T) => T) =>
      setHistory((h) => {
        const next = update(h.present);
        return same(next, h.present) ? h : { past: [...h.past, h.present], present: next, future: [] };
      }),
    [same],
  );
  const undo = useCallback(
    () => setHistory((h) => (h.past.length ? { past: h.past.slice(0, -1), present: h.past.at(-1)!, future: [h.present, ...h.future] } : h)),
    [],
  );
  const redo = useCallback(
    () => setHistory((h) => (h.future.length ? { past: [...h.past, h.present], present: h.future[0]!, future: h.future.slice(1) } : h)),
    [],
  );

  return { present: history.present, canUndo: history.past.length > 0, canRedo: history.future.length > 0, set, undo, redo };
}
