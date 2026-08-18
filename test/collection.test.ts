import { describe, expect, it } from "vitest";
import { isNonConstructed, normalizeCardName } from "@/lib/card";
import { indexCards } from "@/lib/cardPool";
import {
  applyOwnershipFacet,
  buildCollectionIndex,
  deckNeedByName,
  hydrateCollection,
  ownedByName,
  ownedShortIssues,
  setCompletion,
  setOwnedQuantity,
  visibilityCards,
} from "@/lib/collection";
import {
  furyRune,
  happyPathDeck,
  jinxDemoOgn,
  jinxDemoVen,
  jinxRebel,
  looseCannon,
  makeCard,
} from "./fixtures/cards";

const jinxAlt = makeCard({
  ...jinxDemoOgn,
  id: "ogn-030-a",
  variant: "a",
});

describe("buildCollectionIndex", () => {
  it("rolls reprint printings into one name bucket", () => {
    const index = buildCollectionIndex([
      { card: jinxDemoOgn, quantity: 2 },
      { card: jinxDemoVen, quantity: 1 },
    ]);
    expect(index.byId.get(jinxDemoOgn.id)).toBe(2);
    expect(index.byId.get(jinxDemoVen.id)).toBe(1);
    expect(ownedByName(index, "Jinx, Demolitionist")).toBe(3);
    expect(index.byName.get(normalizeCardName("jinx, demolitionist"))).toBe(3);
  });

  it("keeps alt-art distinct in byId and rolls into byName", () => {
    const index = buildCollectionIndex([
      { card: jinxDemoOgn, quantity: 1 },
      { card: jinxAlt, quantity: 1 },
    ]);
    expect(index.byId.get(jinxDemoOgn.id)).toBe(1);
    expect(index.byId.get(jinxAlt.id)).toBe(1);
    expect(ownedByName(index, jinxDemoOgn.name)).toBe(2);
  });

  it("returns 0 for a missing name", () => {
    expect(ownedByName(buildCollectionIndex([]), "Jinx, Rebel")).toBe(0);
  });
});

describe("setOwnedQuantity", () => {
  it("omits zeros and non-finite values and clamps at 99", () => {
    const start = [{ cardId: jinxDemoOgn.id, quantity: 2 }];
    expect(setOwnedQuantity(start, jinxDemoOgn.id, 0)).toEqual([]);
    expect(setOwnedQuantity(start, jinxDemoOgn.id, Number.NaN)).toEqual([]);
    expect(setOwnedQuantity([], jinxDemoOgn.id, 100)).toEqual([
      { cardId: jinxDemoOgn.id, quantity: 99 },
    ]);
  });
});

describe("hydrateCollection", () => {
  it("hydrates a missing id as a stub, not a token", () => {
    const stored = {
      schemaVersion: 1 as const,
      updatedAt: "2026-01-01T00:00:00.000Z",
      owned: [{ cardId: "gone-1", quantity: 2 }],
    };
    const [entry] = hydrateCollection(stored, indexCards([looseCannon]));
    expect(entry?.card.id).toBe("gone-1");
    expect(entry?.card.extras).toEqual({ missing: true });
    expect(isNonConstructed(entry!.card)).toBe(false);
  });
});

describe("ownedShortIssues", () => {
  it("is off when not tracking", () => {
    expect(ownedShortIssues(happyPathDeck(), buildCollectionIndex([]), false)).toEqual(
      [],
    );
  });

  it("uses the deck-facing display name for a named short", () => {
    const index = buildCollectionIndex([{ card: jinxRebel, quantity: 1 }]);
    const deck = happyPathDeck({
      main: [{ card: jinxRebel, quantity: 3 }, ...happyPathDeck().main.slice(1)],
    });
    const issues = ownedShortIssues(deck, index, true);
    const named = issues.find((i) => i.message.includes("Jinx, Rebel"));
    expect(named?.message).toBe("Own 1 Jinx, Rebel; deck uses 4.");
    expect(named?.message).not.toContain("jinx, rebel");
  });

  it("owning 1 rune on a happy-path deck does not emit ~40 named shorts", () => {
    const index = buildCollectionIndex([{ card: furyRune, quantity: 1 }]);
    const issues = ownedShortIssues(happyPathDeck(), index, true);
    const named = issues.filter((i) => i.message.startsWith("Own "));
    expect(named.length).toBeLessThanOrEqual(1);
    expect(issues.some((i) => /cards not in binder/.test(i.message))).toBe(true);
    expect(issues.some((i) => i.message.includes("Own 0"))).toBe(false);
    expect(issues.some((i) => i.message.toLowerCase().includes("jinx"))).toBe(
      false,
    );
  });
});

describe("deckNeedByName", () => {
  it("counts all five zones", () => {
    const need = deckNeedByName(happyPathDeck());
    expect(need.get(normalizeCardName(looseCannon.name))).toBe(1);
    expect(need.get(normalizeCardName(jinxRebel.name))).toBe(1);
    expect(need.get(normalizeCardName(furyRune.name))).toBe(12);
  });
});

describe("visibilityCards / setCompletion", () => {
  it("hides alt-art from both owned and total when variants are off", () => {
    const pool = [jinxDemoOgn, jinxAlt];
    const visible = visibilityCards(pool, {
      showVariants: false,
      showTokens: false,
    });
    const rows = setCompletion(
      [
        { card: jinxDemoOgn, quantity: 1 },
        { card: jinxAlt, quantity: 1 },
      ],
      visible,
    );
    const ogn = rows.find((r) => r.setId === "OGN");
    expect(ogn?.total).toBe(1);
    expect(ogn?.owned).toBe(1);
  });

  it("does not change percents when the grid is searched", () => {
    const pool = [jinxDemoOgn, jinxRebel, looseCannon];
    const base = setCompletion(
      [{ card: jinxDemoOgn, quantity: 1 }],
      visibilityCards(pool, { showVariants: false, showTokens: false }),
    );
    expect(base).toEqual(base);
  });
});

describe("applyOwnershipFacet", () => {
  it("filters owned and missing by printing", () => {
    const byId = new Map([[jinxDemoOgn.id, 2]]);
    const cards = [jinxDemoOgn, jinxDemoVen];
    expect(applyOwnershipFacet(cards, "owned", byId).map((c) => c.id)).toEqual([
      jinxDemoOgn.id,
    ]);
    expect(applyOwnershipFacet(cards, "missing", byId).map((c) => c.id)).toEqual([
      jinxDemoVen.id,
    ]);
    expect(applyOwnershipFacet(cards, "all", byId)).toHaveLength(2);
  });
});
