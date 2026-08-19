import { describe, expect, it } from "vitest";
import { DEFAULT_FILTERS } from "@/components/builder/CardBrowser";
import {
  TYPEAHEAD_LIMIT,
  typeaheadHits,
} from "@/components/builder/TypeaheadAdd";
import { addCardToDeck, emptyDeck } from "@/lib/deck";
import {
  jinxDemoOgn,
  jinxDemoVen,
  makeCard,
  ognSprite,
  recruitNx,
  tokenBuff,
} from "./fixtures/cards";

const altArt = makeCard({
  ...jinxDemoOgn,
  id: "ogn-030-a",
  variant: "a",
});

describe("DEFAULT_FILTERS", () => {
  it("is exported with tokens and variants hidden and name sort", () => {
    expect(DEFAULT_FILTERS).toEqual({
      sets: [],
      factions: [],
      rarities: [],
      types: [],
      showVariants: false,
      showTokens: false,
      sort: "name",
    });
  });
});

describe("typeaheadHits", () => {
  it("ranks constructed matches by name", () => {
    const zebra = makeCard({ id: "z", name: "Zebra Bolt", type: "Spell" });
    const apple = makeCard({ id: "a", name: "Apple Bolt", type: "Spell" });
    const mango = makeCard({ id: "m", name: "Mango Bolt", type: "Spell" });
    const hits = typeaheadHits([zebra, apple, mango], "bolt");
    expect(hits.map((c) => c.name)).toEqual([
      "Apple Bolt",
      "Mango Bolt",
      "Zebra Bolt",
    ]);
  });

  it("caps results at 8", () => {
    const pool = Array.from({ length: 12 }, (_, i) =>
      makeCard({
        id: `alpha-${i}`,
        name: `Alpha ${String(i).padStart(2, "0")}`,
        type: "Unit",
      }),
    );
    const hits = typeaheadHits(pool, "alpha");
    expect(TYPEAHEAD_LIMIT).toBe(8);
    expect(hits).toHaveLength(8);
    expect(hits.map((c) => c.name)).toEqual([
      "Alpha 00",
      "Alpha 01",
      "Alpha 02",
      "Alpha 03",
      "Alpha 04",
      "Alpha 05",
      "Alpha 06",
      "Alpha 07",
    ]);
  });

  it("excludes tokens, unmarked tokens, and hidden variants", () => {
    const pool = [
      tokenBuff,
      recruitNx,
      ognSprite,
      altArt,
      jinxDemoOgn,
      jinxDemoVen,
    ];
    expect(typeaheadHits(pool, "buff").map((c) => c.id)).toEqual([]);
    expect(typeaheadHits(pool, "recruit").map((c) => c.id)).toEqual([]);
    expect(typeaheadHits(pool, "sprite").map((c) => c.id)).toEqual([]);
    expect(typeaheadHits(pool, "demolitionist").map((c) => c.id)).toEqual([
      jinxDemoOgn.id,
      jinxDemoVen.id,
    ]);
  });

  it("leaves addCardToDeck as a second reject for non-constructed", () => {
    const deck = emptyDeck();
    expect(addCardToDeck(deck, tokenBuff).ok).toBe(false);
    expect(addCardToDeck(deck, recruitNx).ok).toBe(false);
    expect(addCardToDeck(deck, ognSprite).ok).toBe(false);
  });
});
