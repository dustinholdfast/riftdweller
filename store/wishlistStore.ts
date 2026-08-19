import { create } from "zustand";
import { toast } from "sonner";
import {
  buildWishlistIndex,
  emptyWishlistIndex,
  hydrateWishlist,
  isTracking as trackingOf,
  setWantedQuantity,
  wasClamped,
  wishedByName as wishedByNameHelper,
} from "@/lib/wishlist";
import { readWishlist, writeWishlist } from "@/lib/storage";
import type { WishlistEntry, WishlistIndex } from "@/types/wishlist";
import type { CardIndex } from "@/types/deck";

export const WISHLIST_AUTOSAVE_MS = 300;

export interface WishlistStore {
  wanted: { cardId: string; quantity: number }[];
  entries: WishlistEntry[];
  index: WishlistIndex;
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

  wishedByName: (name: string) => number;
}

let lastCardIndex: CardIndex = { byId: new Map(), byName: new Map() };
let writeTimer: ReturnType<typeof setTimeout> | null = null;

export function cancelWishlistAutosave(): void {
  if (writeTimer == null) return;
  clearTimeout(writeTimer);
  writeTimer = null;
}

function scheduleWrite(list: {
  schemaVersion: 1;
  updatedAt: string;
  wanted: { cardId: string; quantity: number }[];
}): void {
  cancelWishlistAutosave();
  writeTimer = setTimeout(() => {
    writeTimer = null;
    if (!writeWishlist(list)) {
      toast.error("Couldn't save wishlist (storage full or blocked).");
    }
  }, WISHLIST_AUTOSAVE_MS);
}

function writeNow(list: {
  schemaVersion: 1;
  updatedAt: string;
  wanted: { cardId: string; quantity: number }[];
}): void {
  cancelWishlistAutosave();
  if (!writeWishlist(list)) {
    toast.error("Couldn't save wishlist (storage full or blocked).");
  }
}

export const useWishlistStore = create<WishlistStore>((set, get) => {
  function commit(
    wanted: { cardId: string; quantity: number }[],
    persist: boolean,
    persistNow = false,
  ) {
    if (persist && get().persistLocked) return;
    const updatedAt = new Date().toISOString();
    const entries = hydrateWishlist(
      { schemaVersion: 1, updatedAt, wanted },
      lastCardIndex,
    );
    const index = buildWishlistIndex(entries);
    set({
      wanted,
      entries,
      index,
      updatedAt,
      isTracking: trackingOf(wanted),
      hydrated: true,
      generation: get().generation + 1,
    });
    if (persist) {
      const payload = { schemaVersion: 1 as const, updatedAt, wanted };
      if (persistNow) writeNow(payload);
      else scheduleWrite(payload);
    }
  }

  function refuseIfLocked(): boolean {
    if (!get().persistLocked) return false;
    toast.error("Couldn't read wishlist (unsupported version).");
    return true;
  }

  return {
    wanted: [],
    entries: [],
    index: emptyWishlistIndex(),
    updatedAt: "",
    hydrated: false,
    isTracking: false,
    persistLocked: false,
    generation: 0,

    wishedByName: (name) => wishedByNameHelper(get().index, name),

    hydrateFromStorage: (cardIndex) => {
      lastCardIndex = cardIndex;
      if (get().hydrated) return;
      const read = readWishlist();
      if (read.status === "ok") {
        set({ persistLocked: false });
        commit(read.value.wanted, false);
        return;
      }
      if (read.status === "unsupported") {
        set({ persistLocked: true });
        commit([], false);
        toast.error(
          "Couldn't read wishlist (unsupported version). Clear site data to recover.",
        );
        return;
      }
      set({ persistLocked: false });
      commit([], false);
    },

    rehydrate: (cardIndex) => {
      lastCardIndex = cardIndex;
      const { wanted, persistLocked } = get();
      commit(wanted, false);
      set({ persistLocked });
    },

    setQuantity: (cardId, qty) => {
      if (refuseIfLocked()) return;
      if (wasClamped(qty)) {
        toast.message("At most 99 copies of a printing.");
      }
      commit(setWantedQuantity(get().wanted, cardId, qty), true);
    },

    increment: (cardId, delta = 1) => {
      if (refuseIfLocked()) return;
      const current =
        get().wanted.find((e) => e.cardId === cardId)?.quantity ?? 0;
      const next = current + delta;
      if (wasClamped(next)) {
        toast.message("At most 99 copies of a printing.");
      }
      commit(setWantedQuantity(get().wanted, cardId, next), true);
    },

    decrement: (cardId) => {
      if (refuseIfLocked()) return;
      const current =
        get().wanted.find((e) => e.cardId === cardId)?.quantity ?? 0;
      commit(setWantedQuantity(get().wanted, cardId, current - 1), true);
    },
  };
});
