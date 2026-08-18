import { describe, expect, it } from "vitest";
import { filterAndSortCards } from "@/components/builder/CardBrowser";
import type { BrowserFilters } from "@/components/builder/CardFilters";
import {
  furyRune,
  jinxDemoOgn,
  jinxDemoVen,
  looseCannon,
  makeCard,
  ognSprite,
  recruitNx,
  siphonPower,
  tokenBuff,
} from "./fixtures/cards";

const base: BrowserFilters = {
  sets: [],
  factions: [],
  rarities: [],
  types: [],
  showVariants: false,
  showTokens: false,
  sort: "name",
};

const altArt = makeCard({
  ...jinxDemoOgn,
  id: "ogn-030-a",
  variant: "a",
});

const pool = [
  looseCannon,
  jinxDemoOgn,
  jinxDemoVen,
  siphonPower,
  furyRune,
  tokenBuff,
  recruitNx,
  ognSprite,
  altArt,
];

describe("filterAndSortCards", () => {
  it("AND across facets, OR within a facet", () => {
    const hits = filterAndSortCards(pool, "", {
      ...base,
      sets: ["OGN", "VEN"],
      types: ["Unit"],
      factions: ["fury"],
    });
    expect(hits.map((c) => c.id).sort()).toEqual(
      ["ogn-030-298", "ven-168-166"].sort(),
    );
  });

  it("empty facet is unconstrained", () => {
    const hits = filterAndSortCards(pool, "", base);
    expect(hits.some((c) => c.id === looseCannon.id)).toBe(true);
    expect(hits.some((c) => c.id === siphonPower.id)).toBe(true);
  });

  it("matches search on name or id", () => {
    expect(filterAndSortCards(pool, "demolitionist", base).map((c) => c.id)).toEqual(
      ["ogn-030-298", "ven-168-166"],
    );
    expect(filterAndSortCards(pool, "ogn-301", base).map((c) => c.id)).toEqual([
      looseCannon.id,
    ]);
  });

  it("hides variants and tokens by default", () => {
    const hits = filterAndSortCards(pool, "", base);
    expect(hits.some((c) => c.id === altArt.id)).toBe(false);
    expect(hits.some((c) => c.id === tokenBuff.id)).toBe(false);
    expect(hits.some((c) => c.id === recruitNx.id)).toBe(false);
    expect(hits.some((c) => c.id === ognSprite.id)).toBe(false);
  });

  it("can show variants and tokens", () => {
    const hits = filterAndSortCards(pool, "", {
      ...base,
      showVariants: true,
      showTokens: true,
    });
    expect(hits.some((c) => c.id === altArt.id)).toBe(true);
    expect(hits.some((c) => c.id === tokenBuff.id)).toBe(true);
    expect(hits.some((c) => c.id === recruitNx.id)).toBe(true);
  });

  it("Show tokens alone includes tNN tokens and still hides alt-art", () => {
    const hits = filterAndSortCards(pool, "", {
      ...base,
      showTokens: true,
      showVariants: false,
    });
    expect(hits.some((c) => c.id === tokenBuff.id)).toBe(true);
    expect(hits.some((c) => c.id === recruitNx.id)).toBe(true);
    expect(hits.some((c) => c.id === ognSprite.id)).toBe(true);
    expect(hits.some((c) => c.id === altArt.id)).toBe(false);
  });
});
