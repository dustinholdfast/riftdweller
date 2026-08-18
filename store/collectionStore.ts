import { create } from "zustand";
import { toast } from "sonner";
import {
  buildCollectionIndex,
  emptyCollectionIndex,
  hydrateCollection,
  isTracking as trackingOf,
  ownedByName as ownedByNameHelper,
  setOwnedQuantity,
  wasClamped,
} from "@/lib/collection";
import {
  readCollection,
  writeCollection,
} from "@/lib/storage";
import type { CollectionEntry, CollectionIndex } from "@/types/collection";
import type { CardIndex } from "@/types/deck";

export const COLLECTION_AUTOSAVE_MS = 300;

export interface CollectionStore {
  owned: { cardId: string; quantity: number }[];
  entries: CollectionEntry[];
  index: CollectionIndex;
  updatedAt: string;
  hydrated: boolean;
  isTracking: boolean;
  persistLocked: boolean;
  generation: number;

  hydrateFromStorage: (cardIndex: CardIndex) => void;
  rehydrate: (cardIndex: CardIndex) => void;
  setQuantity: (cardId: string, qty: number) => void;
  increment: (cardId: string, delta?: number) => void;
  decrement: (cardId: string) => void;
  replaceAll: (owned: { cardId: string; quantity: number }[]) => void;
  mergeIn: (owned: { cardId: string; quantity: number }[]) => void;
  clear: () => void;

  ownedByName: (name: string) => number;
}

let lastCardIndex: CardIndex = { byId: new Map(), byName: new Map() };
let writeTimer: ReturnType<typeof setTimeout> | null = null;

export function cancelCollectionAutosave(): void {
  if (writeTimer == null) return;
  clearTimeout(writeTimer);
  writeTimer = null;
}

function scheduleWrite(col: {
  schemaVersion: 1;
  updatedAt: string;
  owned: { cardId: string; quantity: number }[];
}): void {
  cancelCollectionAutosave();
  writeTimer = setTimeout(() => {
    writeTimer = null;
    if (!writeCollection(col)) {
      toast.error("Couldn't save collection (storage full or blocked).");
    }
  }, COLLECTION_AUTOSAVE_MS);
}

function writeNow(col: {
  schemaVersion: 1;
  updatedAt: string;
  owned: { cardId: string; quantity: number }[];
}): void {
  cancelCollectionAutosave();
  if (!writeCollection(col)) {
    toast.error("Couldn't save collection (storage full or blocked).");
  }
}

export const useCollectionStore = create<CollectionStore>((set, get) => {
  function commit(
    owned: { cardId: string; quantity: number }[],
    persist: boolean,
    persistNow = false,
  ) {
    if (persist && get().persistLocked) return;
    const updatedAt = new Date().toISOString();
    const entries = hydrateCollection(
      { schemaVersion: 1, updatedAt, owned },
      lastCardIndex,
    );
    const index = buildCollectionIndex(entries);
    set({
      owned,
      entries,
      index,
      updatedAt,
      isTracking: trackingOf(owned),
      hydrated: true,
      generation: get().generation + 1,
    });
    if (persist) {
      const payload = { schemaVersion: 1 as const, updatedAt, owned };
      if (persistNow) writeNow(payload);
      else scheduleWrite(payload);
    }
  }

  function refuseIfLocked(): boolean {
    if (!get().persistLocked) return false;
    toast.error("Couldn't read collection (unsupported version).");
    return true;
  }

  return {
    owned: [],
    entries: [],
    index: emptyCollectionIndex(),
    updatedAt: "",
    hydrated: false,
    isTracking: false,
    persistLocked: false,
    generation: 0,

    ownedByName: (name) => ownedByNameHelper(get().index, name),

    hydrateFromStorage: (cardIndex) => {
      lastCardIndex = cardIndex;
      if (get().hydrated) return;
      const read = readCollection();
      if (read.status === "ok") {
        set({ persistLocked: false });
        commit(read.value.owned, false);
        return;
      }
      if (read.status === "unsupported") {
        set({ persistLocked: true });
        commit([], false);
        toast.error(
          "Couldn't read collection (unsupported version). Import → Replace a v1 file to recover.",
        );
        return;
      }
      set({ persistLocked: false });
      commit([], false);
    },

    rehydrate: (cardIndex) => {
      lastCardIndex = cardIndex;
      const { owned, persistLocked } = get();
      commit(owned, false);
      set({ persistLocked });
    },

    setQuantity: (cardId, qty) => {
      if (refuseIfLocked()) return;
      if (wasClamped(qty)) {
        toast.message("At most 99 copies of a printing.");
      }
      commit(setOwnedQuantity(get().owned, cardId, qty), true);
    },

    increment: (cardId, delta = 1) => {
      if (refuseIfLocked()) return;
      const current = get().owned.find((e) => e.cardId === cardId)?.quantity ?? 0;
      const next = current + delta;
      if (wasClamped(next)) {
        toast.message("At most 99 copies of a printing.");
      }
      commit(setOwnedQuantity(get().owned, cardId, next), true);
    },

    decrement: (cardId) => {
      if (refuseIfLocked()) return;
      const current = get().owned.find((e) => e.cardId === cardId)?.quantity ?? 0;
      commit(setOwnedQuantity(get().owned, cardId, current - 1), true);
    },

    replaceAll: (owned) => {
      set({ persistLocked: false });
      commit(owned, true, true);
    },

    mergeIn: (incoming) => {
      if (refuseIfLocked()) return;
      let next = get().owned;
      for (const row of incoming) {
        next = setOwnedQuantity(next, row.cardId, row.quantity);
      }
      commit(next, true, true);
    },

    clear: () => {
      if (refuseIfLocked()) return;
      commit([], true, true);
    },
  };
});
