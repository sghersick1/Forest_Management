export type DocumentKey = `feature:${string}` | `section:${string}`;

type Drafts = Partial<Record<DocumentKey, unknown[]>>;
type SaveState = {
  content: Drafts;
  status: "saved" | "saving" | "error" | "recovered";
  ready: boolean;
};
type Pending = {
  content: unknown[];
  timer?: ReturnType<typeof setTimeout>;
  flight?: Promise<boolean>;
  problem?: "error" | "recovered";
};

const initialState: SaveState = { content: {}, status: "saved", ready: false };

export function createPlanSaveQueue(
  write: (key: DocumentKey, content: unknown[]) => Promise<void>,
  initialContent: Drafts,
  draftKey?: string,
) {
  const pending = new Map<DocumentKey, Pending>();
  const listeners = new Set<() => void>();
  let state = initialState;

  function publish(content = state.content) {
    const entries = [...pending.values()];
    const status = entries.some((entry) => entry.problem === "error") ? "error"
      : entries.some((entry) => entry.problem === "recovered") ? "recovered"
      : entries.length ? "saving" : "saved";
    state = { content, status, ready: true };
    listeners.forEach((listener) => listener());
  }

  function readDrafts(): Drafts {
    if (!draftKey) return {};
    try {
      const stored: unknown = JSON.parse(sessionStorage.getItem(draftKey) ?? "{}");
      return stored && typeof stored === "object" && !Array.isArray(stored) ? stored as Drafts : {};
    } catch {
      return {};
    }
  }

  function updateDraft(key: DocumentKey, content: unknown[], remove = false) {
    if (!draftKey) return;
    try {
      const drafts = readDrafts();
      if (remove) {
        if (JSON.stringify(drafts[key]) !== JSON.stringify(content)) return;
        delete drafts[key];
      } else {
        drafts[key] = content;
      }
      if (Object.keys(drafts).length) sessionStorage.setItem(draftKey, JSON.stringify(drafts));
      else sessionStorage.removeItem(draftKey);
    } catch {
      // Autosave still works if session storage is disabled or full.
    }
  }

  async function drain(key: DocumentKey, entry: Pending): Promise<boolean> {
    entry.problem = undefined;
    publish();
    do {
      clearTimeout(entry.timer);
      const content = entry.content;
      try {
        await write(key, content);
      } catch (error) {
        console.error("Could not save plan document", error);
        entry.problem = "error";
        publish();
        return false;
      }
      if (entry.content === content) {
        pending.delete(key);
        updateDraft(key, content, true);
        publish();
        return true;
      }
    } while (true);
  }

  function flush(key: DocumentKey, entry: Pending) {
    if (!entry.flight) {
      entry.flight = drain(key, entry).finally(() => { entry.flight = undefined; });
    }
    return entry.flight;
  }

  return {
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
    getSnapshot: () => state,
    getServerSnapshot: () => initialState,
    restore() {
      if (state.ready) return;
      const recovered: Drafts = {};
      const stored = readDrafts();
      for (const key of Object.keys(initialContent) as DocumentKey[]) {
        const content = stored[key];
        if (!Array.isArray(content)) continue;
        if (JSON.stringify(content) === JSON.stringify(initialContent[key])) {
          updateDraft(key, content, true);
          continue;
        }
        recovered[key] = content;
        pending.set(key, { content, problem: "recovered" });
      }
      publish(recovered);
    },
    stage(key: DocumentKey, content: unknown[]) {
      updateDraft(key, content);
      const entry = pending.get(key) ?? { content };
      entry.content = content;
      entry.problem = undefined;
      pending.set(key, entry);
      if (!entry.flight) {
        clearTimeout(entry.timer);
        entry.timer = setTimeout(() => void flush(key, entry), 700);
      }
      publish({ ...state.content, [key]: content });
    },
    hasPending: () => pending.size > 0,
    async saveAll() {
      while (pending.size) {
        const results = await Promise.all([...pending].map(([key, entry]) => flush(key, entry)));
        if (results.some((saved) => !saved)) return false;
      }
      return true;
    },
    disconnect() {
      for (const entry of pending.values()) clearTimeout(entry.timer);
    },
  };
}
