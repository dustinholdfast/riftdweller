import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { filterAndSortCards } from "@/components/builder/CardBrowser";
import type { BrowserFilters } from "@/components/builder/CardFilters";
import { normalizeCardName } from "@/lib/card";
import {
  applyBinderFacet,
  applyOwnershipFacet,
  buildCollectionIndex,
} from "@/lib/collection";
import { addCardToDeck, emptyDeck } from "@/lib/deck";
import {
  furyRune,
  jinxDemoOgn,
  jinxDemoVen,
  jinxRebel,
  looseCannon,
  siphonPower,
} from "./fixtures/cards";

const baseFilters: BrowserFilters = {
  sets: [],
  factions: [],
  rarities: [],
  types: [],
  showVariants: false,
  showTokens: false,
  sort: "name",
};

const jinxList = {
  ...emptyDeck("Jinx"),
  legend: looseCannon,
  chosenChampion: jinxRebel,
  main: [{ card: jinxDemoOgn, quantity: 3 }],
  runes: [{ card: furyRune, quantity: 12 }],
  battlefields: [],
};

const pool = [
  looseCannon,
  jinxRebel,
  jinxDemoOgn,
  jinxDemoVen,
  furyRune,
  siphonPower,
];

function ids(cards: { id: string }[]): string[] {
  return cards.map((c) => c.id).sort();
}

describe("applyBinderFacet", () => {
  it("all returns the same list", () => {
    const index = buildCollectionIndex([{ card: furyRune, quantity: 1 }]);
    expect(applyBinderFacet(pool, "all", index, jinxList)).toBe(pool);
  });

  it("owned is a name rollup, not a printing filter", () => {
    const index = buildCollectionIndex([{ card: jinxDemoOgn, quantity: 2 }]);
    expect(ids(applyBinderFacet(pool, "owned", index, jinxList))).toEqual(
      ids([jinxDemoOgn, jinxDemoVen]),
    );
    expect(
      applyOwnershipFacet(pool, "owned", index.byId).map((c) => c.id),
    ).toEqual([jinxDemoOgn.id]);
  });

  it("short is deck-aware, not the whole unowned pool", () => {
    const index = buildCollectionIndex([{ card: furyRune, quantity: 1 }]);
    const short = applyBinderFacet(pool, "short", index, jinxList);
    expect(ids(short)).toEqual(
      ids([looseCannon, jinxRebel, jinxDemoOgn, jinxDemoVen, furyRune]),
    );
    expect(short.some((c) => c.id === siphonPower.id)).toBe(false);
    expect(index.byName.get(normalizeCardName(furyRune.name))).toBe(1);
  });

  it("short drops a name once the binder covers the open deck", () => {
    const index = buildCollectionIndex([
      { card: furyRune, quantity: 12 },
      { card: jinxDemoOgn, quantity: 3 },
      { card: looseCannon, quantity: 1 },
      { card: jinxRebel, quantity: 1 },
    ]);
    expect(applyBinderFacet(pool, "short", index, jinxList)).toEqual([]);
  });

  it("still filters when the binder is conceptually not tracking", () => {
    const empty = buildCollectionIndex([]);
    const short = applyBinderFacet(pool, "short", empty, jinxList);
    expect(short.some((c) => c.id === siphonPower.id)).toBe(false);
    expect(ids(short)).toEqual(
      ids([looseCannon, jinxRebel, jinxDemoOgn, jinxDemoVen, furyRune]),
    );
  });

  it("applies after filterAndSortCards", () => {
    const index = buildCollectionIndex([{ card: furyRune, quantity: 1 }]);
    const filtered = filterAndSortCards(pool, "jinx", baseFilters);
    expect(ids(applyBinderFacet(filtered, "short", index, jinxList))).toEqual(
      ids([jinxRebel, jinxDemoOgn, jinxDemoVen]),
    );
  });
});

describe("addCard is independent of the binder facet", () => {
  it("adds an unowned name that Short would hide from the pool", () => {
    const index = buildCollectionIndex([{ card: furyRune, quantity: 1 }]);
    expect(
      applyBinderFacet([siphonPower], "short", index, jinxList),
    ).toEqual([]);
    const result = addCardToDeck(jinxList, siphonPower);
    expect(result.ok).toBe(true);
    expect(result.deck.main.some((e) => e.card.id === siphonPower.id)).toBe(
      true,
    );
  });
});

describe("CardBrowser binder facet wiring", () => {
  it("keeps Wave 2 intent and hides tabs until tracking", () => {
    const src = readFileSync(
      join(process.cwd(), "components/builder/CardBrowser.tsx"),
      "utf8",
    );
    expect(src).toMatch(/import type \{ BrowserCommand \}/);
    expect(src).toMatch(/useState<BinderFacet>\("all"\)/);
    expect(src).toMatch(/s\.isTracking/);
    expect(src).toMatch(/s\.generation/);
    expect(src).toMatch(/useDeckStore\(\(s\) => s\.deck\)/);
    expect(src).toMatch(/applyBinderFacet/);
    expect(src).toMatch(/filterAndSortCards/);
    expect(src).toMatch(/isTracking \? facet : "all"/);
    expect(src).toMatch(/TabsTrigger value="short"/);
    expect(src).not.toMatch(/intent\.binderFacet/);
    expect(src).not.toMatch(/setQuantity/);
  });

  it("does not import BrowserCommand from collection", () => {
    const src = readFileSync(join(process.cwd(), "lib/collection.ts"), "utf8");
    expect(src).toMatch(/export function applyBinderFacet/);
    expect(src).not.toMatch(/BrowserCommand/);
  });
});
