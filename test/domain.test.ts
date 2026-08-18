import { describe, expect, it } from "vitest";
import {
  cardMatchesIdentity,
  identitySet,
  isColorless,
  normalizeDomain,
} from "@/lib/domain";
import { jinxDemoOgn, looseCannon, makeCard, siphonPower } from "./fixtures/cards";

describe("normalizeDomain", () => {
  it('maps "Fury" to "fury"', () => {
    expect(normalizeDomain("Fury")).toBe("fury");
  });

  it("trims and lowercases", () => {
    expect(normalizeDomain("  Chaos ")).toBe("chaos");
  });
});

describe("isColorless / cardMatchesIdentity", () => {
  const identity = identitySet(looseCannon)!;

  it("treats Colorless domains as legal", () => {
    const colorless = makeCard({
      id: "c1",
      name: "Colorless Gear",
      type: "Gear",
      domains: ["Colorless"],
    });
    expect(isColorless(colorless)).toBe(true);
    expect(cardMatchesIdentity(colorless, identity)).toBe(true);
  });

  it("treats empty domains as colorless / legal", () => {
    const empty = makeCard({
      id: "c2",
      name: "No Domain",
      type: "Unit",
      domains: [],
    });
    expect(isColorless(empty)).toBe(true);
    expect(cardMatchesIdentity(empty, identity)).toBe(true);
  });

  it("allows a dual-domain card whose colors are both in identity", () => {
    const dual = makeCard({
      id: "c3",
      name: "Chaos Fury Spell",
      type: "Spell",
      domains: ["Chaos", "Fury"],
    });
    expect(cardMatchesIdentity(dual, identity)).toBe(true);
  });

  it("rejects a dual-domain card if either color is outside identity", () => {
    const furyMind = makeCard({
      id: "c4",
      name: "Fury Mind",
      type: "Spell",
      domains: ["Fury", "Mind"],
    });
    expect(cardMatchesIdentity(furyMind, identity)).toBe(false);
    expect(cardMatchesIdentity(siphonPower, identity)).toBe(false);
  });

  it("ignores faction when domains are present", () => {
    const mindFactionFuryDomain = makeCard({
      ...jinxDemoOgn,
      id: "c5",
      faction: "mind",
      domains: ["Fury"],
    });
    expect(cardMatchesIdentity(mindFactionFuryDomain, identity)).toBe(true);
  });
});
