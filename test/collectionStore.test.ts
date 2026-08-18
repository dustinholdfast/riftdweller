import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { indexCards } from "@/lib/cardPool";
import { COLLECTION_KEY } from "@/lib/storage";
import {
  COLLECTION_AUTOSAVE_MS,
  cancelCollectionAutosave,
  useCollectionStore,
} from "@/store/collectionStore";
import { jinxDemoOgn, looseCannon } from "./fixtures/cards";

const pool = indexCards([jinxDemoOgn, looseCannon]);

function resetStore() {
  cancelCollectionAutosave();
  localStorage.clear();
  useCollectionStore.setState({
    owned: [],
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
  cancelCollectionAutosave();
  vi.useRealTimers();
});

describe("useCollectionStore", () => {
  it("hydrates an empty binder when nothing is stored", () => {
    useCollectionStore.getState().hydrateFromStorage(pool);
    const s = useCollectionStore.getState();
    expect(s.isTracking).toBe(false);
    expect(s.hydrated).toBe(true);
    expect(s.persistLocked).toBe(false);
    expect(s.owned).toEqual([]);
  });

  it("persists a setQuantity after the debounce", () => {
    useCollectionStore.getState().hydrateFromStorage(pool);
    useCollectionStore.getState().setQuantity(jinxDemoOgn.id, 2);
    vi.advanceTimersByTime(COLLECTION_AUTOSAVE_MS);
    const raw = localStorage.getItem(COLLECTION_KEY);
    expect(raw).toBeTruthy();
    const parsed = JSON.parse(raw!) as { schemaVersion: number; owned: unknown };
    expect(parsed.schemaVersion).toBe(1);
    expect(parsed.owned).toEqual([{ cardId: jinxDemoOgn.id, quantity: 2 }]);
  });

  it("drops an id when decrementing to 0", () => {
    useCollectionStore.getState().hydrateFromStorage(pool);
    useCollectionStore.getState().setQuantity(jinxDemoOgn.id, 1);
    useCollectionStore.getState().decrement(jinxDemoOgn.id);
    expect(useCollectionStore.getState().owned).toEqual([]);
    expect(useCollectionStore.getState().isTracking).toBe(false);
  });

  it("rehydrate does not re-read localStorage", () => {
    useCollectionStore.getState().hydrateFromStorage(pool);
    useCollectionStore.getState().setQuantity(jinxDemoOgn.id, 3);
    localStorage.setItem(
      COLLECTION_KEY,
      JSON.stringify({
        schemaVersion: 1,
        updatedAt: "x",
        owned: [{ cardId: looseCannon.id, quantity: 9 }],
      }),
    );
    useCollectionStore.getState().rehydrate(pool);
    expect(useCollectionStore.getState().owned).toEqual([
      { cardId: jinxDemoOgn.id, quantity: 3 },
    ]);
  });

  it("does not read localStorage when the module is imported", () => {
    localStorage.setItem(COLLECTION_KEY, "should-not-be-read-at-import");
    expect(useCollectionStore.getState().hydrated).toBe(false);
    expect(useCollectionStore.getState().owned).toEqual([]);
  });

  it("locks everyday writers when schemaVersion is 2", () => {
    const raw = JSON.stringify({
      schemaVersion: 2,
      updatedAt: "2026-01-01T00:00:00.000Z",
      owned: [{ cardId: "x", quantity: 1 }],
    });
    localStorage.setItem(COLLECTION_KEY, raw);
    useCollectionStore.getState().hydrateFromStorage(pool);
    expect(useCollectionStore.getState().persistLocked).toBe(true);
    useCollectionStore.getState().setQuantity(jinxDemoOgn.id, 4);
    useCollectionStore.getState().increment(jinxDemoOgn.id);
    useCollectionStore.getState().mergeIn([{ cardId: jinxDemoOgn.id, quantity: 1 }]);
    useCollectionStore.getState().clear();
    expect(localStorage.getItem(COLLECTION_KEY)).toBe(raw);
  });

  it("replaceAll unlocks a v2 key and writes v1", () => {
    localStorage.setItem(
      COLLECTION_KEY,
      JSON.stringify({
        schemaVersion: 2,
        updatedAt: "2026-01-01T00:00:00.000Z",
        owned: [{ cardId: "x", quantity: 1 }],
      }),
    );
    useCollectionStore.getState().hydrateFromStorage(pool);
    useCollectionStore.getState().replaceAll([
      { cardId: jinxDemoOgn.id, quantity: 1 },
    ]);
    expect(useCollectionStore.getState().persistLocked).toBe(false);
    const parsed = JSON.parse(localStorage.getItem(COLLECTION_KEY)!) as {
      schemaVersion: number;
      owned: { cardId: string; quantity: number }[];
    };
    expect(parsed.schemaVersion).toBe(1);
    expect(parsed.owned).toEqual([{ cardId: jinxDemoOgn.id, quantity: 1 }]);
  });

  it("does not drop an unflushed increment on rehydrate", () => {
    useCollectionStore.getState().hydrateFromStorage(pool);
    useCollectionStore.getState().increment(jinxDemoOgn.id);
    useCollectionStore.getState().rehydrate(pool);
    expect(useCollectionStore.getState().ownedByName(jinxDemoOgn.name)).toBe(1);
  });
});
