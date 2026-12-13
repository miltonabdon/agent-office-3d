/**
 * Tiny imperative channel between the quote director and the per-character bubbles, so showing a
 * bubble touches only that character's component (a few times a minute), never a store or a frame.
 */
type Listener = (text: string | null) => void;

const listeners = new Map<string, Listener>();

export const quoteBus = {
  subscribe(key: string, fn: Listener): () => void {
    listeners.set(key, fn);
    return () => {
      if (listeners.get(key) === fn) listeners.delete(key);
    };
  },
  emit(key: string, text: string | null): void {
    listeners.get(key)?.(text);
  },
  clearAll(): void {
    for (const fn of listeners.values()) fn(null);
  },
};
