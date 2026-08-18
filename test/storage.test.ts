import { describe, expect, it } from "vitest";
import { isNonConstructed } from "@/lib/card";
import { indexCards } from "@/lib/cardPool";
import {
  COLLECTION_KEY,
  hydrateDeck,
  isStoredCollection,
  readCollection,
  toStoredDeck,
} from "@/lib/storage";
import {
  altarToUnity,
  aspirantsClimb,
  backAlleyBar,
  happyPathDeck,
  jinxRebel,
  looseCannon,
  makeCard,
} from "./fixtures/cards";

describe("toStoredDeck / hydrateDeck", () => {
  it("round-trips ids, quantities, notes, and zone cards", () => {
    const original = happyPathDeck({ notes: "jinx midrange" });
    const stored = toStoredDeck(original);
    expect(stored.schemaVersion).toBe(1);
    expect(stored.legendId).toBe(looseCannon.id);
    expect(stored.chosenChampionId).toBe(jinxRebel.id);
    expect(stored.main).toEqual(
      original.main.map((e) => ({ cardId: e.card.id, quantity: e.quantity })),
    );
    expect(stored.runes).toEqual(
      original.runes.map((e) => ({ cardId: e.card.id, quantity: e.quantity })),
    );
    expect(stored.battlefieldIds).toEqual([
      altarToUnity.id,
      aspirantsClimb.id,
      backAlleyBar.id,
    ]);
    expect(stored.notes).toBe("jinx midrange");

    const index = indexCards([
      original.legend!,
      original.chosenChampion!,
      ...original.main.map((e) => e.card),
      ...original.runes.map((e) => e.card),
      ...original.battlefields,
    ]);
    const hydrated = hydrateDeck(stored, index);

    expect(hydrated.id).toBe(original.id);
    expect(hydrated.name).toBe(original.name);
    expect(hydrated.notes).toBe("jinx midrange");
    expect(hydrated.legend).toEqual(original.legend);
    expect(hydrated.chosenChampion).toEqual(original.chosenChampion);
    expect(hydrated.main).toEqual(original.main);
    expect(hydrated.runes).toEqual(original.runes);
    expect(hydrated.battlefields).toEqual(original.battlefields);
    expect(hydrated.createdAt).toBe(original.createdAt);
    expect(hydrated.updatedAt).toBe(original.updatedAt);
  });

  it("hydrates a missing id as a stub with extras.missing", () => {
    const gone = makeCard({
      id: "missing-ogn-999",
      name: "Gone",
      type: "Unit",
    });
    const stored = toStoredDeck({
      ...happyPathDeck(),
      legend: looseCannon,
      main: [{ card: gone, quantity: 2 }],
    });
    const hydrated = hydrateDeck(stored, indexCards([looseCannon]));
    const stub = hydrated.main[0]?.card;

    expect(stub).toBeDefined();
    expect(stub.id).toBe("missing-ogn-999");
    expect(stub.name).toBe("missing-ogn-999");
    expect(stub.extras).toEqual({ missing: true });
    expect(hydrated.legend).toEqual(looseCannon);
    expect(isNonConstructed(stub)).toBe(false);
  });
});

describe("isStoredCollection / readCollection", () => {
  it("accepts a valid v1 binder", () => {
    expect(
      isStoredCollection({
        schemaVersion: 1,
        updatedAt: "2026-01-01T00:00:00.000Z",
        owned: [{ cardId: "ogn-030-298", quantity: 2 }],
      }),
    ).toBe(true);
    expect(
      isStoredCollection({
        schemaVersion: 1,
        updatedAt: "2026-01-01T00:00:00.000Z",
        owned: [{ cardId: "ogn-030-298", quantity: 0 }],
      }),
    ).toBe(false);
    expect(
      isStoredCollection({
        schemaVersion: 1,
        updatedAt: "2026-01-01T00:00:00.000Z",
        owned: [{ cardId: "ogn-030-298", quantity: Number.NaN }],
      }),
    ).toBe(false);
  });

  it("tags missing, corrupt, and unsupported reads", () => {
    localStorage.removeItem(COLLECTION_KEY);
    expect(readCollection()).toEqual({ status: "missing" });
    localStorage.setItem(COLLECTION_KEY, "{not-json");
    expect(readCollection().status).toBe("corrupt");
    localStorage.setItem(
      COLLECTION_KEY,
      JSON.stringify({ schemaVersion: 2, updatedAt: "x", owned: [] }),
    );
    const unsupported = readCollection();
    expect(unsupported.status).toBe("unsupported");
  });
});
