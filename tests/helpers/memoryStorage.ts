/** Minimal in-memory `Storage` for Node tests (install with `vi.stubGlobal('localStorage', memoryStorage())`). */
export function memoryStorage(initial: Record<string, string> = {}): Storage {
  const mem = new Map<string, string>(Object.entries(initial));
  return {
    get length() {
      return mem.size;
    },
    clear: () => mem.clear(),
    getItem: (k) => (mem.has(k) ? mem.get(k)! : null),
    key: (i) => [...mem.keys()][i] ?? null,
    removeItem: (k) => {
      mem.delete(k);
    },
    setItem: (k, v) => {
      mem.set(k, String(v));
    },
  };
}
