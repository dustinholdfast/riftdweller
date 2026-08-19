import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { isNonConstructed, normalizeCardName } from "@/lib/card";
import { indexCards } from "@/lib/cardPool";
import { buildCollectionIndex, ownedShortIssues } from "@/lib/collection";
import {
  isStoredWishlist,
  readWishlist,
  WISHLIST_KEY,
  writeWishlist,
} from "@/lib/storage";
import {
  buildWishlistIndex,
  hydrateWishlist,
  isTracking,
  setWantedQuantity,
  wishedByName,
} from "@/lib/wishlist";
import {
  happyPathDeck,
  jinxDemoOgn,
  jinxDemoVen,
  looseCannon,
} from "./fixtures/cards";

describe("isTracking / setWantedQuantity", () => {
  it("is off when wanted is empty and on once any printing is listed", () => {
    expect(isTracking([])).toBe(false);
    expect(isTracking([{ cardId: jinxDemoOgn.id, quantity: 1 }])).toBe(true);
  });

  it("omits zeros and non-finite values and clamps at 99", () => {
    const start = [{ cardId: jinxDemoOgn.id, quantity: 2 }];
    expect(setWantedQuantity(start, jinxDemoOgn.id, 0)).toEqual([]);
    expect(setWantedQuantity(start, jinxDemoOgn.id, Number.NaN)).toEqual([]);
    expect(setWantedQuantity([], jinxDemoOgn.id, 100)).toEqual([
      { cardId: jinxDemoOgn.id, quantity: 99 },
    ]);
  });
});

describe("buildWishlistIndex", () => {
  it("rolls reprint printings into wishedByName", () => {
    const index = buildWishlistIndex([
      { card: jinxDemoOgn, quantity: 2 },
      { card: jinxDemoVen, quantity: 1 },
    ]);
    expect(index.byId.get(jinxDemoOgn.id)).toBe(2);
    expect(index.byId.get(jinxDemoVen.id)).toBe(1);
    expect(wishedByName(index, "Jinx, Demolitionist")).toBe(3);
    expect(index.byName.get(normalizeCardName("jinx, demolitionist"))).toBe(3);
  });
});

describe("hydrateWishlist", () => {
  it("hydrates a missing id as a stub, not a token", () => {
    const stored = {
      schemaVersion: 1 as const,
      updatedAt: "2026-01-01T00:00:00.000Z",
      wanted: [{ cardId: "gone-1", quantity: 2 }],
    };
    const [entry] = hydrateWishlist(stored, indexCards([looseCannon]));
    expect(entry?.card.id).toBe("gone-1");
    expect(entry?.card.extras).toEqual({ missing: true });
    expect(isNonConstructed(entry!.card)).toBe(false);
  });
});

describe("isStoredWishlist / readWishlist", () => {
  it("accepts a valid v1 list and rejects qty 0", () => {
    expect(
      isStoredWishlist({
        schemaVersion: 1,
        updatedAt: "2026-01-01T00:00:00.000Z",
        wanted: [{ cardId: "ogn-030-298", quantity: 2 }],
      }),
    ).toBe(true);
    expect(
      isStoredWishlist({
        schemaVersion: 1,
        updatedAt: "2026-01-01T00:00:00.000Z",
        wanted: [{ cardId: "ogn-030-298", quantity: 0 }],
      }),
    ).toBe(false);
  });

  it("tags missing, corrupt, and unsupported reads", () => {
    localStorage.removeItem(WISHLIST_KEY);
    expect(readWishlist()).toEqual({ status: "missing" });
    localStorage.setItem(WISHLIST_KEY, "{not-json");
    expect(readWishlist().status).toBe("corrupt");
    localStorage.setItem(
      WISHLIST_KEY,
      JSON.stringify({ schemaVersion: 2, updatedAt: "x", wanted: [] }),
    );
    expect(readWishlist().status).toBe("unsupported");
  });

  it("writes the sibling key and never touches the binder", () => {
    localStorage.clear();
    expect(
      writeWishlist({
        schemaVersion: 1,
        updatedAt: "2026-01-01T00:00:00.000Z",
        wanted: [{ cardId: jinxDemoOgn.id, quantity: 1 }],
      }),
    ).toBe(true);
    expect(localStorage.getItem("riftdweller:collection:v1")).toBeNull();
    expect(localStorage.getItem(WISHLIST_KEY)).toContain(jinxDemoOgn.id);
  });
});

describe("wishlist does not pollute owned-short or addCard", () => {
  it("does not emit owned-short for wished names", () => {
    const emptyBinder = buildCollectionIndex([]);
    expect(ownedShortIssues(happyPathDeck(), emptyBinder, false)).toEqual([]);
    expect(ownedShortIssues(happyPathDeck(), emptyBinder, true).every((i) => i.code === "owned-short")).toBe(
      true,
    );
    const src = readFileSync(join(process.cwd(), "lib/collection.ts"), "utf8");
    expect(src).not.toMatch(/wishlist/i);
    expect(src).not.toMatch(/wishedByName/);
  });

  it("does not change addCard", () => {
    const deckSrc = readFileSync(join(process.cwd(), "lib/deck.ts"), "utf8");
    expect(deckSrc).toMatch(/export function addCardToDeck/);
    expect(deckSrc).not.toMatch(/wishlist/i);
    const storeSrc = readFileSync(
      join(process.cwd(), "store/wishlistStore.ts"),
      "utf8",
    );
    expect(storeSrc).not.toMatch(/addCard/);
    expect(storeSrc).not.toMatch(/collectionStore/);
  });
});

describe("wishlist overlay wiring", () => {
  it("does not add a Wish facet to All/Owned/Short", () => {
    const src = readFileSync(
      join(process.cwd(), "components/builder/CardBrowser.tsx"),
      "utf8",
    );
    expect(src).toMatch(/TabsTrigger value="short"/);
    expect(src).not.toMatch(/Wish/i);
    expect(src).not.toMatch(/wishlist/i);
  });

  it("hydrates wishlist after the pool in both shells", () => {
    const builder = readFileSync(
      join(process.cwd(), "components/builder/BuilderShell.tsx"),
      "utf8",
    );
    const collection = readFileSync(
      join(process.cwd(), "components/collection/CollectionShell.tsx"),
      "utf8",
    );
    expect(builder).toMatch(/useWishlistStore\.getState\(\)\.hydrateFromStorage/);
    expect(builder).toMatch(/useWishlistStore\.getState\(\)\.rehydrate/);
    expect(collection).toMatch(/useWishlistStore\.getState\(\)\.hydrateFromStorage/);
  });

  it("keeps localStore private and uses riftdweller:wishlist:v1", () => {
    const src = readFileSync(join(process.cwd(), "lib/storage.ts"), "utf8");
    expect(src).toMatch(/export const WISHLIST_KEY = "riftdweller:wishlist:v1"/);
    expect(src).toMatch(/export function readWishlist/);
    expect(src).toMatch(/export function writeWishlist/);
    expect(src).not.toMatch(/export function localStore/);
    expect(src).not.toMatch(/export \{[^}]*localStore/);
  });

  it("tile heart increments want and never calls addCard", () => {
    const src = readFileSync(
      join(process.cwd(), "components/builder/CardTile.tsx"),
      "utf8",
    );
    expect(src).toMatch(/incrementWant\(card\.id, e\.shiftKey \? 3 : 1\)/);
    expect(src).toMatch(/title=\{`Want \$\{wantQty\}`\}/);
    expect(src).toMatch(/W \{wantQty\}/);
    expect(src).toMatch(/if \(!s\.isTracking\) return undefined/);
    expect(src).not.toMatch(/addCard/);
    expect(src).toMatch(
      /onClick=\{\(e\) => \{\s*e\.preventDefault\(\);\s*e\.stopPropagation\(\);\s*incrementWant/,
    );
  });
});
