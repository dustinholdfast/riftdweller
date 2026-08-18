import { describe, expect, it } from "vitest";
import { matchChosenChampion } from "@/lib/card";
import {
  addCardToDeck,
  emptyDeck,
  mainCountForLimit,
  mainProgressLabel,
  mainSlotsRemaining,
} from "@/lib/deck";
import {
  ACTIONABLE_WARNING_CODES,
  bannerState,
  validateDeck,
} from "@/lib/validation";
import {
  CHOSEN_COUNTS_TOWARD_MAIN,
  type ValidationIssue,
} from "@/types/deck";
import {
  altarToUnity,
  aspirantsClimb,
  backAlleyBar,
  bannedJinx,
  calmRune,
  fillerUnits,
  furyRune,
  happyPathDeck,
  hydrationStub,
  jinxDemoOgn,
  jinxDemoVen,
  jinxRebel,
  looseCannon,
  makeCard,
  ognSprite,
  recruitNx,
  siphonPower,
  tokenBuff,
} from "./fixtures/cards";

function codes(issues: ValidationIssue[]): string[] {
  return issues.map((i) => i.code);
}

describe("CHOSEN_COUNTS_TOWARD_MAIN", () => {
  it("defaults to false (champion outside the 40)", () => {
    expect(CHOSEN_COUNTS_TOWARD_MAIN).toBe(false);
  });
});

describe("validateDeck", () => {
  it("flags an empty deck with missing pieces and count errors", () => {
    const result = validateDeck(emptyDeck());
    expect(codes(result.issues)).toEqual(
      expect.arrayContaining([
        "missing-legend",
        "missing-champion",
        "main-count",
        "rune-count",
        "battlefield-count-low",
      ]),
    );
    expect(result.isLegal).toBe(false);
    expect(bannerState(result)).toBe("illegal");
    expect(result.counts).toMatchObject({
      main: 0,
      mainForLimit: 0,
      runes: 0,
      battlefields: 0,
      hasLegend: false,
      hasChampion: false,
    });
  });

  it("accepts a 40/12/1/1/3 happy path as legal with a green banner", () => {
    const result = validateDeck(happyPathDeck());
    expect(result.issues).toEqual([]);
    expect(result.isLegal).toBe(true);
    expect(bannerState(result)).toBe("legal");
    expect(result.counts).toMatchObject({
      main: 40,
      mainForLimit: 40,
      runes: 12,
      battlefields: 3,
      hasLegend: true,
      hasChampion: true,
    });
  });

  it("does not amber a legal deck just because champion tags are empty", () => {
    const deck = happyPathDeck();
    expect(deck.legend?.tags ?? []).toEqual([]);
    expect(matchChosenChampion(deck.legend, deck.chosenChampion)).toBe(
      "unknown",
    );
    const result = validateDeck(deck);
    expect(codes(result.issues)).not.toContain("champion-tag-mismatch");
    expect(bannerState(result)).toBe("legal");
  });

  it("treats 39 main as main-count when the flag is false", () => {
    const deck = happyPathDeck({ main: fillerUnits(39) });
    const result = validateDeck(deck, { chosenCountsTowardMain: false });
    expect(codes(result.issues)).toContain("main-count");
    expect(result.counts.main).toBe(39);
    expect(result.counts.mainForLimit).toBe(39);
    expect(result.isLegal).toBe(false);
  });

  it("treats 39 main + champion as legal when the flag is true", () => {
    const deck = happyPathDeck({ main: fillerUnits(39) });
    const result = validateDeck(deck, { chosenCountsTowardMain: true });
    expect(codes(result.issues)).not.toContain("main-count");
    expect(result.counts.main).toBe(39);
    expect(result.counts.mainForLimit).toBe(40);
    expect(result.isLegal).toBe(true);
    expect(bannerState(result)).toBe("legal");
  });

  it("uses the production constant when opts are omitted", () => {
    const deck = happyPathDeck({ main: fillerUnits(39) });
    const result = validateDeck(deck);
    expect(result.counts.mainForLimit).toBe(
      mainCountForLimit(deck, CHOSEN_COUNTS_TOWARD_MAIN),
    );
    expect(codes(result.issues)).toContain("main-count");
  });

  it("errors on 4 copies of the same name via reprint ids", () => {
    const deck = happyPathDeck({
      main: [
        { card: jinxDemoOgn, quantity: 2 },
        { card: jinxDemoVen, quantity: 2 },
        ...fillerUnits(36),
      ],
    });
    const result = validateDeck(deck);
    expect(codes(result.issues)).toContain("copy-limit-main");
    expect(result.isLegal).toBe(false);
  });

  it("errors on 1 champion + 3 main copies of the same name", () => {
    const deck = happyPathDeck({
      chosenChampion: jinxRebel,
      main: [{ card: jinxRebel, quantity: 3 }, ...fillerUnits(37)],
    });
    const result = validateDeck(deck);
    expect(codes(result.issues)).toContain("copy-limit-main");
    expect(result.isLegal).toBe(false);
  });

  it("allows 6+6 runes of the same name", () => {
    const deck = happyPathDeck({
      runes: [
        { card: furyRune, quantity: 6 },
        { card: { ...furyRune, id: "ogn-r-fury-alt" }, quantity: 6 },
      ],
    });
    const result = validateDeck(deck);
    expect(codes(result.issues)).not.toContain("copy-limit-main");
    expect(codes(result.issues)).not.toContain("rune-count");
    expect(result.isLegal).toBe(true);
  });

  it("flags an off-domain spell as domain-identity", () => {
    const deck = happyPathDeck({
      main: [{ card: siphonPower, quantity: 1 }, ...fillerUnits(39)],
    });
    const result = validateDeck(deck);
    expect(codes(result.issues)).toContain("domain-identity");
    expect(result.isLegal).toBe(false);
  });

  it("flags OGN Recruit (NX) and OGN Sprite in main as token-in-deck", () => {
    const recruitDeck = happyPathDeck({
      main: [{ card: recruitNx, quantity: 1 }, ...fillerUnits(39)],
    });
    const spriteDeck = happyPathDeck({
      main: [{ card: ognSprite, quantity: 1 }, ...fillerUnits(39)],
    });
    expect(codes(validateDeck(recruitDeck).issues)).toContain("token-in-deck");
    expect(codes(validateDeck(spriteDeck).issues)).toContain("token-in-deck");
  });

  it("flags a tNN token in main as token-in-deck", () => {
    const deck = happyPathDeck({
      main: [{ card: tokenBuff, quantity: 1 }, ...fillerUnits(39)],
    });
    expect(codes(validateDeck(deck).issues)).toContain("token-in-deck");
  });

  it("flags a hydration stub as missing-card, not token-in-deck", () => {
    const deck = happyPathDeck({
      main: [{ card: hydrationStub, quantity: 1 }, ...fillerUnits(39)],
    });
    const result = validateDeck(deck);
    expect(codes(result.issues)).toContain("missing-card");
    expect(codes(result.issues)).not.toContain("token-in-deck");
    expect(result.isLegal).toBe(false);
  });

  it("treats is_banned as an actionable warning that stays isLegal", () => {
    const deck = happyPathDeck({
      main: [{ card: bannedJinx, quantity: 3 }, ...fillerUnits(37)],
    });
    const result = validateDeck(deck);
    expect(codes(result.issues)).toEqual(["banned-card"]);
    expect(result.issues[0]?.severity).toBe("warning");
    expect(result.isLegal).toBe(true);
    expect(bannerState(result)).toBe("warning");
  });

  it("warns when battlefields are under 3 and ambers the banner", () => {
    const deck = happyPathDeck({
      battlefields: [altarToUnity, aspirantsClimb],
    });
    const result = validateDeck(deck);
    expect(codes(result.issues)).toEqual(["battlefield-count-low"]);
    expect(result.issues[0]?.severity).toBe("warning");
    expect(result.isLegal).toBe(true);
    expect(bannerState(result)).toBe("warning");
  });

  it("errors on two battlefields with the same name and different ids", () => {
    const deck = happyPathDeck({
      battlefields: [
        altarToUnity,
        { ...altarToUnity, id: "ogn-bf-altar-alt" },
        backAlleyBar,
      ],
    });
    const result = validateDeck(deck);
    expect(codes(result.issues)).toContain("battlefield-duplicate");
    expect(result.isLegal).toBe(false);
  });

  it("errors when a Unit is in battlefields", () => {
    const deck = happyPathDeck({
      battlefields: [jinxRebel, altarToUnity, aspirantsClimb],
    });
    const result = validateDeck(deck);
    expect(codes(result.issues)).toContain("wrong-zone");
    expect(result.isLegal).toBe(false);
  });

  it("does not emit a ValidationIssue when the champion tag is unknown", () => {
    const deck = happyPathDeck();
    expect(matchChosenChampion(deck.legend, deck.chosenChampion)).toBe(
      "unknown",
    );
    const result = validateDeck(deck);
    expect(result.issues.some((i) => i.code.startsWith("champion-tag"))).toBe(
      false,
    );
  });

  it("warns when both sides have tags and they differ", () => {
    const deck = happyPathDeck({
      legend: { ...looseCannon, tags: ["Jinx"] },
      chosenChampion: { ...jinxRebel, tags: ["Ahri"] },
    });
    expect(matchChosenChampion(deck.legend, deck.chosenChampion)).toBe(
      "mismatch",
    );
    const result = validateDeck(deck);
    expect(codes(result.issues)).toContain("champion-tag-mismatch");
    expect(result.issues.find((i) => i.code === "champion-tag-mismatch")?.severity).toBe(
      "warning",
    );
    expect(result.isLegal).toBe(true);
    expect(bannerState(result)).toBe("warning");
  });

  it("errors when more than 3 battlefields are present", () => {
    const extra = makeCard({
      id: "ogn-bf-extra",
      name: "Windswept Hill",
      type: "Battlefield",
      domains: ["Colorless"],
    });
    const result = validateDeck(
      happyPathDeck({
        battlefields: [altarToUnity, aspirantsClimb, backAlleyBar, extra],
      }),
    );
    expect(codes(result.issues)).toContain("battlefield-count-high");
    expect(result.isLegal).toBe(false);
    expect(bannerState(result)).toBe("illegal");
  });
});

describe("deck 40-count helpers", () => {
  it("reports progress without the champion when the flag is false", () => {
    const deck = happyPathDeck({ main: fillerUnits(39) });
    expect(mainProgressLabel(deck, false)).toBe("39 / 40");
    expect(mainCountForLimit(deck, false)).toBe(39);
    expect(mainSlotsRemaining(deck, false)).toBe(1);
  });

  it("includes the champion in progress when the flag is true", () => {
    const deck = happyPathDeck({ main: fillerUnits(39) });
    expect(mainProgressLabel(deck, true)).toBe("40 / 40");
    expect(mainCountForLimit(deck, true)).toBe(40);
    expect(mainSlotsRemaining(deck, true)).toBe(0);
  });

  it("lets addCardToDeck fill 40 main with a champion set when the flag is false", () => {
    const extra = makeCard({
      id: "extra-unit",
      name: "Extra Unit",
      type: "Unit",
      domains: ["Fury"],
    });
    const deck = happyPathDeck({ main: fillerUnits(39) });
    expect(addCardToDeck(deck, extra, { chosenCountsTowardMain: false }).ok).toBe(
      true,
    );
    expect(addCardToDeck(deck, extra, { chosenCountsTowardMain: true }).ok).toBe(
      false,
    );
  });

  it("rejects non-constructed adds", () => {
    expect(addCardToDeck(happyPathDeck({ main: [] }), recruitNx).ok).toBe(false);
    expect(addCardToDeck(happyPathDeck({ main: [] }), tokenBuff).ok).toBe(false);
  });

  it("does not apply a 3-copy cap to runes", () => {
    let deck = emptyDeck();
    const added = addCardToDeck(deck, furyRune, { quantity: 6 });
    expect(added.ok).toBe(true);
    deck = added.deck;
    const again = addCardToDeck(deck, { ...furyRune, id: "fury-alt" }, {
      quantity: 6,
    });
    expect(again.ok).toBe(true);
    expect(again.deck.runes[0]?.quantity).toBe(12);
  });

  it("rejects a Calm Rune only via validation, not the 3-copy rule", () => {
    const deck = happyPathDeck({
      runes: [
        { card: furyRune, quantity: 6 },
        { card: calmRune, quantity: 6 },
      ],
    });
    const result = validateDeck(deck);
    expect(codes(result.issues)).toContain("domain-identity");
    expect(codes(result.issues)).not.toContain("copy-limit-main");
  });
});

describe("owned-short banner wiring", () => {
  it("treats owned-short as an actionable warning without failing isLegal", () => {
    expect(ACTIONABLE_WARNING_CODES.has("owned-short")).toBe(true);
    const legal = validateDeck(happyPathDeck());
    expect(legal.isLegal).toBe(true);
    const merged = {
      ...legal,
      issues: [
        ...legal.issues,
        {
          code: "owned-short",
          severity: "warning" as const,
          message: "Own 1 Fury Rune; deck uses 12.",
        },
      ],
    };
    expect(bannerState(merged)).toBe("warning");
    expect(merged.isLegal).toBe(true);
  });
});
