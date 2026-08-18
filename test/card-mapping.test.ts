import { describe, expect, it } from "vitest";
import {
  isNonConstructed,
  isToken,
  mapApiCard,
  normalizeCardName,
} from "@/lib/card";
import sample from "./fixtures/riftscribe-list-sample.json";

const cards = sample.map(mapApiCard);
const byId = Object.fromEntries(cards.map((c) => [c.id, c]));

describe("mapApiCard", () => {
  it("maps the Jinx reprint pair ogn-030-298 / ven-168-166", () => {
    const ogn = byId["ogn-030-298"];
    const ven = byId["ven-168-166"];
    expect(ogn).toBeDefined();
    expect(ven).toBeDefined();
    expect(ogn.name).toBe("Jinx, Demolitionist");
    expect(ven.name).toBe("Jinx, Demolitionist");
    expect(ogn.set_id).toBe("OGN");
    expect(ven.set_id).toBe("VEN");
    expect(ogn.collector_number).toBe(30);
    expect(ven.collector_number).toBe(168);
    expect(ogn.type).toBe("Unit");
    expect(ven.type).toBe("Unit");
    expect(ogn.domains).toEqual(["Fury"]);
    expect(ven.domains).toEqual(["Fury"]);
    expect(ogn.faction).toBe("fury");
    expect(ogn.variant).toBe("");
    expect(ogn.is_banned).toBe(false);
    expect(ogn.stats).toEqual({ energy: 3, might: 4, power: 1 });
    expect(ogn.image).toContain("ogn-030-298");
    expect(ogn.image_thumb?.medium).toContain("medium");
    expect(normalizeCardName(ogn.name)).toBe(normalizeCardName(ven.name));
    expect(isNonConstructed(ogn)).toBe(false);
    expect(isNonConstructed(ven)).toBe(false);
  });

  it("maps token unl-t04 with type null", () => {
    const token = byId["unl-t04"];
    expect(token.name).toBe("Buff");
    expect(token.set_id).toBe("UNL");
    expect(token.variant).toBe("t04");
    expect(token.type).toBeNull();
    expect(isToken(token)).toBe(true);
    expect(isNonConstructed(token)).toBe(true);
  });

  it("maps VEN rune ven-r01 (variant r01)", () => {
    const rune = byId["ven-r01"];
    expect(rune.name).toBe("Fury Rune");
    expect(rune.set_id).toBe("VEN");
    expect(rune.variant).toBe("r01");
    expect(rune.type).toBe("Rune");
    expect(rune.domains).toEqual(["Fury"]);
    expect(isToken(rune)).toBe(false);
    expect(isNonConstructed(rune)).toBe(false);
  });

  it("maps star id ogn-301-star-298", () => {
    const star = byId["ogn-301-star-298"];
    expect(star.name).toBe("Loose Cannon");
    expect(star.id).toBe("ogn-301-star-298");
    expect(star.variant).toBe("star");
    expect(star.type).toBe("Legend");
    expect(star.rarity).toBe("showcase");
    expect(star.domains).toEqual(["Chaos", "Fury"]);
    expect(isNonConstructed(star)).toBe(false);
  });

  it("marks OGN Recruit (NX) as non-constructed", () => {
    const recruit = byId["ogn-272-298"];
    expect(recruit.name).toBe("Recruit (NX)");
    expect(recruit.set_id).toBe("OGN");
    expect(recruit.type).toBe("Unit");
    expect(recruit.variant).toBe("");
    expect(isNonConstructed(recruit)).toBe(true);
  });

  it("marks OGN Sprite as non-constructed", () => {
    const sprite = byId["ogn-274-298"];
    expect(sprite.name).toBe("Sprite");
    expect(sprite.set_id).toBe("OGN");
    expect(sprite.type).toBe("Unit");
    expect(isNonConstructed(sprite)).toBe(true);
  });
});
