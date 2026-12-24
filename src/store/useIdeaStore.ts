import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { z } from "zod";
import { EXAMPLE } from "@/lib/example";
import {
  briefSchema,
  entrySchema,
  type Brief,
  type Entry,
  type Format,
  type GenerateRequest,
  type Pack,
  type PartialPack,
  type Section,
} from "@/lib/schema";
import { readEvents } from "@/lib/stream";

const MAX_ENTRIES = 12;

type State = {
  brief: Brief;
  /** Newest first. The result on screen is one of these, so edits are saved automatically. */
  entries: Entry[];
  currentId: string | null;
  /** What is being written right now, or null when idle. */
  busy: GenerateRequest["section"] | null;
  partial: PartialPack | null;
  error: string | null;
  undo: { entry: Entry; section: Section } | null;
};

type Actions = {
  setBrief: (change: Partial<Brief>) => void;
  setFormat: (format: Format) => void;
  generate: () => Promise<void>;
  rewrite: (section: Section) => Promise<void>;
  cancel: () => void;
  showExample: () => void;
  open: (id: string) => void;
  remove: (id: string) => void;
  select: (index: number) => void;
  editTitle: (text: string) => void;
  editPack: (change: Partial<Pack>) => void;
  undoRewrite: () => void;
};

// Not React state: nothing on screen depends on it.
let request: AbortController | null = null;

async function callApi(body: GenerateRequest, signal: AbortSignal, onPartial: (partial: PartialPack) => void) {
  const response = await fetch("/api/generate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal,
  });
  if (!response.ok || !response.body) {
    const problem = (await response.json().catch(() => null)) as { message?: string } | null;
    throw new Error(problem?.message ?? "Something went wrong. Try again.");
  }
  for await (const event of readEvents(response.body)) {
    if (event.type === "partial") onPartial(event.data);
    else if (event.type === "done") return event.data;
    else throw new Error(event.message);
  }
  throw new Error("The connection dropped before the ideas were finished. Try again.");
}

const messageFrom = (error: unknown) =>
  error instanceof TypeError
    ? "Couldn't reach the server. Check your connection and try again."
    : error instanceof Error
      ? error.message
      : "Something went wrong. Try again.";

const newEntry = (brief: Brief, pack: Pack, isExample = false): Entry => ({
  id: crypto.randomUUID(),
  createdAt: Date.now(),
  isExample,
  brief,
  pack,
  selected: 0,
});

export const useIdeaStore = create<State & Actions>()(
  persist(
    (set, get) => {
      const updateEntry = (id: string | null, change: (entry: Entry) => Entry) =>
        set((state) => ({ entries: state.entries.map((entry) => (entry.id === id ? change(entry) : entry)) }));

      const addEntry = (entry: Entry) =>
        set((state) => ({
          entries: [entry, ...state.entries].slice(0, MAX_ENTRIES),
          currentId: entry.id,
          undo: null,
          error: null,
        }));

      /** Runs one request at a time. A cancelled request can never overwrite a newer one. */
      const run = async (body: GenerateRequest, onDone: (result: Partial<Pack>) => void) => {
        request?.abort();
        const own = new AbortController();
        request = own;
        set({ busy: body.section, partial: null, error: null, undo: null });
        try {
          const result = await callApi(body, own.signal, (partial) => {
            if (request === own) set({ partial });
          });
          if (request === own) onDone(result);
        } catch (error) {
          if (request === own) set({ error: messageFrom(error) });
        } finally {
          if (request === own) {
            request = null;
            set({ busy: null, partial: null });
          }
        }
      };

      return {
        brief: { format: "film", topic: "", moods: [], language: "English", details: "" },
        entries: [],
        currentId: null,
        busy: null,
        partial: null,
        error: null,
        undo: null,

        setBrief: (change) => set((state) => ({ brief: { ...state.brief, ...change } })),
        // Each format has its own moods, so switching clears them.
        setFormat: (format) =>
          set((state) => (state.brief.format === format ? state : { brief: { ...state.brief, format, moods: [] } })),

        generate: async () => {
          const checked = briefSchema.safeParse(get().brief);
          if (!checked.success) {
            set({ error: checked.error.issues[0]?.message ?? "Check the brief and try again." });
            return;
          }
          await run({ brief: checked.data, section: "all" }, (pack) => addEntry(newEntry(checked.data, pack as Pack)));
        },

        rewrite: async (section) => {
          const entry = get().entries.find(({ id }) => id === get().currentId);
          if (!entry) return;
          const { pack, selected, brief } = entry;
          const avoid = {
            titles: pack.titles.map((title) => title.text.slice(0, 300)),
            description: [pack.description.slice(0, 300)],
            hashtags: [],
          }[section];
          const chosenTitle = section === "titles" ? undefined : pack.titles[selected]?.text.slice(0, 300);
          // Uses the brief this result came from, not whatever is in the form now.
          await run({ brief, section, chosenTitle, avoid }, (result) => {
            const before = get().entries.find(({ id }) => id === entry.id);
            if (!before) return;
            updateEntry(entry.id, (current) => ({
              ...current,
              pack: { ...current.pack, ...result },
              selected: section === "titles" ? 0 : current.selected,
            }));
            set({ undo: { entry: before, section } });
          });
        },

        cancel: () => {
          request?.abort();
          request = null;
          set({ busy: null, partial: null });
        },

        showExample: () => {
          get().cancel();
          const existing = get().entries.find((entry) => entry.isExample);
          if (existing) get().open(existing.id);
          else {
            addEntry(newEntry(EXAMPLE.brief, EXAMPLE.pack, true));
            set({ brief: EXAMPLE.brief });
          }
        },

        open: (id) => {
          const entry = get().entries.find((item) => item.id === id);
          if (!entry) return;
          get().cancel();
          set({ currentId: id, brief: entry.brief, undo: null, error: null });
        },

        remove: (id) =>
          set((state) => {
            const entries = state.entries.filter((entry) => entry.id !== id);
            return {
              entries,
              currentId: state.currentId === id ? (entries[0]?.id ?? null) : state.currentId,
              undo: null,
            };
          }),

        select: (index) => updateEntry(get().currentId, (entry) => ({ ...entry, selected: index })),

        editTitle: (text) =>
          updateEntry(get().currentId, (entry) => ({
            ...entry,
            pack: {
              ...entry.pack,
              titles: entry.pack.titles.map((title, index) => (index === entry.selected ? { ...title, text } : title)),
            },
          })),

        editPack: (change) =>
          updateEntry(get().currentId, (entry) => ({ ...entry, pack: { ...entry.pack, ...change } })),

        // Restores only the rewritten section, so later edits elsewhere survive.
        undoRewrite: () => {
          const { undo } = get();
          if (!undo) return;
          const old = undo.entry;
          const restored: Record<Section, Partial<Pack>> = {
            titles: { titles: old.pack.titles, coverText: old.pack.coverText },
            description: { description: old.pack.description },
            hashtags: { hashtags: old.pack.hashtags },
          };
          updateEntry(old.id, (entry) => ({
            ...entry,
            pack: { ...entry.pack, ...restored[undo.section] },
            selected: undo.section === "titles" ? old.selected : entry.selected,
          }));
          set({ undo: null });
        },
      };
    },
    {
      name: "idea-machine",
      version: 1,
      storage: createJSONStorage(() => localStorage),
      // The server can't see localStorage, so we load it after the first render instead.
      skipHydration: true,
      partialize: ({ brief, entries, currentId }) => ({ brief, entries, currentId }),
      // Browser storage can be stale or hand-edited, so it is checked like any other input.
      merge: (saved, current) => {
        const draft = z.object({ ...briefSchema.shape, topic: z.string(), details: z.string() });
        const parsed = z
          .object({ brief: draft, entries: z.array(entrySchema), currentId: z.string().nullable() })
          .safeParse(saved);
        return parsed.success ? { ...current, ...parsed.data } : current;
      },
    },
  ),
);

export const useCurrentEntry = () =>
  useIdeaStore((state) => state.entries.find((entry) => entry.id === state.currentId) ?? null);
