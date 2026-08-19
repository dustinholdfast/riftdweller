import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { indexCards } from "@/lib/cardPool";
import { COLLECTION_KEY, WISHLIST_KEY } from "@/lib/storage";
import {
  cancelWishlistAutosave,
  useWishlistStore,
  WISHLIST_AUTOSAVE_MS,
} from "@/store/wishlistStore";
import { jinxDemoOgn, looseCannon } from "./fixtures/cards";

const pool = indexCards([jinxDemoOgn, looseCannon]);

function resetStore() {
  cancelWishlistAutosave();
  localStorage.clear();
  useWishlistStore.setState({
    wanted: [],
    entries: [],
    index: { byId: new Map(), byName: new Map() },
    updatedAt: "",
    hydrated: false,
    isTracking: false,
    persistLocked: false,
    generation: 0,
  });
}

beforeEach(() => {
  vi.useFakeTimers();
  resetStore();
});

afterEach(() => {
  cancelWishlistAutosave();
  vi.useRealTimers();
});

describe("useWishlistStore", () => {
  it("hydrates an empty list when nothing is stored", () => {
    useWishlistStore.getState().hydrateFromStorage(pool);
    const s = useWishlistStore.getState();
    expect(s.isTracking).toBe(false);
    expect(s.hydrated).toBe(true);
    expect(s.persistLocked).toBe(false);
    expect(s.wanted).toEqual([]);
  });

  it("persists a setQuantity after the debounce", () => {
    useWishlistStore.getState().hydrateFromStorage(pool);
    useWishlistStore.getState().setQuantity(jinxDemoOgn.id, 2);
    vi.advanceTimersByTime(WISHLIST_AUTOSAVE_MS);
    const raw = localStorage.getItem(WISHLIST_KEY);
    expect(raw).toBeTruthy();
    const parsed = JSON.parse(raw!) as { schemaVersion: number; wanted: unknown };
    expect(parsed.schemaVersion).toBe(1);
    expect(parsed.wanted).toEqual([{ cardId: jinxDemoOgn.id, quantity: 2 }]);
    expect(localStorage.getItem(COLLECTION_KEY)).toBeNull();
  });

  it("drops an id when decrementing to 0 and stops tracking", () => {
    useWishlistStore.getState().hydrateFromStorage(pool);
    useWishlistStore.getState().setQuantity(jinxDemoOgn.id, 1);
    expect(useWishlistStore.getState().isTracking).toBe(true);
    useWishlistStore.getState().decrement(jinxDemoOgn.id);
    expect(useWishlistStore.getState().wanted).toEqual([]);
    expect(useWishlistStore.getState().isTracking).toBe(false);
  });

  it("rehydrate does not re-read localStorage", () => {
    useWishlistStore.getState().hydrateFromStorage(pool);
    useWishlistStore.getState().setQuantity(jinxDemoOgn.id, 3);
    localStorage.setItem(
      WISHLIST_KEY,
      JSON.stringify({
        schemaVersion: 1,
        updatedAt: "x",
        wanted: [{ cardId: looseCannon.id, quantity: 9 }],
      }),
    );
    useWishlistStore.getState().rehydrate(pool);
    expect(useWishlistStore.getState().wanted).toEqual([
      { cardId: jinxDemoOgn.id, quantity: 3 },
    ]);
  });

  it("does not read localStorage when the module is imported", () => {
    localStorage.setItem(WISHLIST_KEY, "should-not-be-read-at-import");
    expect(useWishlistStore.getState().hydrated).toBe(false);
    expect(useWishlistStore.getState().wanted).toEqual([]);
  });

  it("locks everyday writers when schemaVersion is 2", () => {
    const raw = JSON.stringify({
      schemaVersion: 2,
      updatedAt: "2026-01-01T00:00:00.000Z",
      wanted: [{ cardId: "x", quantity: 1 }],
    });
    localStorage.setItem(WISHLIST_KEY, raw);
    useWishlistStore.getState().hydrateFromStorage(pool);
    expect(useWishlistStore.getState().persistLocked).toBe(true);
    useWishlistStore.getState().setQuantity(jinxDemoOgn.id, 4);
    useWishlistStore.getState().increment(jinxDemoOgn.id);
    useWishlistStore.getState().decrement(jinxDemoOgn.id);
    expect(localStorage.getItem(WISHLIST_KEY)).toBe(raw);
  });

  it("does not drop an unflushed increment on rehydrate", () => {
    useWishlistStore.getState().hydrateFromStorage(pool);
    useWishlistStore.getState().increment(jinxDemoOgn.id);
    useWishlistStore.getState().rehydrate(pool);
    expect(useWishlistStore.getState().wishedByName(jinxDemoOgn.name)).toBe(1);
  });

  it("clamps increment at 99", () => {
    useWishlistStore.getState().hydrateFromStorage(pool);
    useWishlistStore.getState().setQuantity(jinxDemoOgn.id, 98);
    useWishlistStore.getState().increment(jinxDemoOgn.id, 3);
    expect(useWishlistStore.getState().wanted).toEqual([
      { cardId: jinxDemoOgn.id, quantity: 99 },
    ]);
  });

  it("never merges wanted into owned", () => {
    useWishlistStore.getState().hydrateFromStorage(pool);
    useWishlistStore.getState().increment(jinxDemoOgn.id);
    expect(useWishlistStore.getState().wanted[0]?.cardId).toBe(jinxDemoOgn.id);
    expect(
      (useWishlistStore.getState() as { owned?: unknown }).owned,
    ).toBeUndefined();
    vi.advanceTimersByTime(WISHLIST_AUTOSAVE_MS);
    expect(localStorage.getItem(COLLECTION_KEY)).toBeNull();
  });
});
