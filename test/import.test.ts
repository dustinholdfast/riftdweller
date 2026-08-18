import { describe, expect, it } from "vitest";
import { indexCards } from "@/lib/cardPool";
import { emptyDeck } from "@/lib/deck";
import { toJson, toText } from "@/lib/export";
import {
  applyLeftoverPick,
  formatImportCandidateLabel,
  isHydratedDeckExport,
  parseDeckJson,
  parseDeckText,
} from "@/lib/import";
import { toStoredDeck } from "@/lib/storage";
import {
  altarToUnity,
  aspirantsClimb,
  backAlleyBar,
  calmRune,
  furyRune,
  happyPathDeck,
  jinxDemoOgn,
  jinxDemoVen,
  jinxRebel,
  looseCannon,
  makeCard,
  siphonPower,
} from "./fixtures/cards";

const hextech = makeCard({
  id: "ogn-gear-hex",
  name: "Hextech Converter",
  type: "Gear",
  faction: "fury",
  domains: ["Fury"],
});

const jinxAlt = makeCard({
  ...jinxDemoOgn,
  id: "ogn-030-a",
  variant: "a",
});

const NOW = "2026-08-18T00:00:00.000Z";

function testIndex() {
  return indexCards([
    looseCannon,
    jinxRebel,
    jinxDemoOgn,
    jinxDemoVen,
    jinxAlt,
    furyRune,
    calmRune,
    altarToUnity,
    aspirantsClimb,
    backAlleyBar,
    siphonPower,
    hextech,
  ]);
}

describe("parseDeckText", () => {
  it("leaves bare reprint names as ambiguous leftovers with constructed candidates", () => {
    const { stored, leftovers } = parseDeckText(
      "3 Jinx, Demolitionist",
      testIndex(),
      NOW,
    );

    expect(stored.main).toEqual([]);
    expect(leftovers).toHaveLength(1);
    expect(leftovers[0]).toMatchObject({
      line: "3 Jinx, Demolitionist",
      section: "main",
      qty: 3,
      name: "Jinx, Demolitionist",
      reason: "ambiguous",
    });
    expect(leftovers[0]?.candidates).toEqual([
      { id: jinxDemoOgn.id, set_id: "OGN", variant: "" },
      { id: jinxDemoVen.id, set_id: "VEN", variant: "" },
    ]);
  });

  it("resolves a unique Fury Rune and does not treat hidden alt-arts as reprints", () => {
    const uniqueJinx = indexCards([jinxDemoOgn, jinxAlt, furyRune]);
    const rune = parseDeckText("6 Fury Rune", uniqueJinx, NOW);
    expect(rune.leftovers).toEqual([]);
    expect(rune.stored.main).toEqual([{ cardId: furyRune.id, quantity: 6 }]);
    expect(rune.stored.runes).toEqual([]);

    const headed = parseDeckText(
      "// Rune Deck\n6 Fury Rune\n",
      uniqueJinx,
      NOW,
    );
    expect(headed.stored.runes).toEqual([{ cardId: furyRune.id, quantity: 6 }]);

    const jinx = parseDeckText("3 Jinx, Demolitionist", uniqueJinx, NOW);
    expect(jinx.leftovers).toEqual([]);
    expect(jinx.stored.main).toEqual([{ cardId: jinxDemoOgn.id, quantity: 3 }]);
  });

  it("merges two Siphon Power lines into one main row qty 4", () => {
    const { stored, leftovers } = parseDeckText(
      "2 Siphon Power\n2 Siphon Power\n",
      testIndex(),
      NOW,
    );
    expect(leftovers).toEqual([]);
    expect(stored.main).toEqual([{ cardId: siphonPower.id, quantity: 4 }]);
  });

  it("skips qty 0 and leftover-skips qty over 99", () => {
    const { stored, leftovers } = parseDeckText(
      "0 Siphon Power\n100 Siphon Power\n2 Siphon Power\n",
      testIndex(),
      NOW,
    );
    expect(stored.main).toEqual([{ cardId: siphonPower.id, quantity: 2 }]);
    expect(leftovers).toEqual([
      {
        line: "100 Siphon Power",
        section: "main",
        qty: 100,
        name: "Siphon Power",
        reason: "qty",
      },
    ]);
  });

  it("keeps 4 copies of a Main name for validateDeck", () => {
    const { stored, leftovers } = parseDeckText(
      "4 Siphon Power",
      testIndex(),
      NOW,
    );
    expect(leftovers).toEqual([]);
    expect(stored.main).toEqual([{ cardId: siphonPower.id, quantity: 4 }]);
  });

  it("keeps a deck name that starts with Updated and ignores only the toText stamp", () => {
    const deck = { ...emptyDeck("Updated Jinx"), updatedAt: NOW };
    const { nameFromFile, stored } = parseDeckText(
      toText(deck),
      testIndex(),
      NOW,
    );
    expect(nameFromFile).toBe("Updated Jinx");
    expect(stored.name).toBe("Updated Jinx");

    const stampFirst = parseDeckText(
      `# Updated ${NOW}\n1 Loose Cannon\n`,
      testIndex(),
      NOW,
    );
    expect(stampFirst.nameFromFile).toBeNull();
    expect(stampFirst.stored.name).toBe("Untitled Deck");
  });

  it("routes a Legend name in default Main into main[], not legendId", () => {
    const { stored, leftovers } = parseDeckText(
      "1 Loose Cannon",
      testIndex(),
      NOW,
    );
    expect(leftovers).toEqual([]);
    expect(stored.legendId).toBeNull();
    expect(stored.main).toEqual([{ cardId: looseCannon.id, quantity: 1 }]);
  });

  it("reads toText headers, name, notes, and last-wins slots", () => {
    const otherLegend = makeCard({
      id: "ogn-legend-other",
      name: "Other Legend",
      type: "Legend",
      faction: "fury",
      domains: ["Fury"],
    });
    const { stored, leftovers, nameFromFile } = parseDeckText(
      [
        "# Legal Jinx",
        "# Updated 2026-08-18T00:00:00.000Z",
        "",
        "// Legend",
        "Loose Cannon",
        "Other Legend",
        "",
        "// Chosen Champion",
        "1 Jinx, Rebel",
        "",
        "// Main Deck (6)",
        "2 Siphon Power",
        "1 Hextech Converter",
        "",
        "// Rune Deck (12)",
        "6 Fury Rune",
        "6 Calm Rune",
        "",
        "// Battlefields",
        "Altar to Unity",
        "Altar to Unity",
        "Aspirant's Climb",
        "",
        "// Notes",
        "Aggro plan",
        "",
      ].join("\n"),
      indexCards([
        ...testIndex().byId.values(),
        otherLegend,
      ]),
      NOW,
    );

    expect(nameFromFile).toBe("Legal Jinx");
    expect(stored.name).toBe("Legal Jinx");
    expect(stored.createdAt).toBe(NOW);
    expect(stored.updatedAt).toBe(NOW);
    expect(stored.legendId).toBe(otherLegend.id);
    expect(stored.chosenChampionId).toBe(jinxRebel.id);
    expect(stored.main).toEqual([
      { cardId: siphonPower.id, quantity: 2 },
      { cardId: hextech.id, quantity: 1 },
    ]);
    expect(stored.runes).toEqual([
      { cardId: furyRune.id, quantity: 6 },
      { cardId: calmRune.id, quantity: 6 },
    ]);
    expect(stored.battlefieldIds).toEqual([
      altarToUnity.id,
      aspirantsClimb.id,
    ]);
    expect(stored.notes).toBe("Aggro plan");
    expect(leftovers).toEqual([]);
  });

  it("records unknown and bad-line leftovers with the current section", () => {
    const { leftovers, stored } = parseDeckText(
      "2 Not A Card\nSiphon Power\n",
      testIndex(),
      NOW,
    );
    expect(stored.main).toEqual([]);
    expect(leftovers).toEqual([
      {
        line: "2 Not A Card",
        section: "main",
        qty: 2,
        name: "Not A Card",
        reason: "unknown",
      },
      {
        line: "Siphon Power",
        section: "main",
        qty: 0,
        reason: "bad-line",
      },
    ]);
  });
});

describe("applyLeftoverPick", () => {
  it("writes leftover section and qty without mutating the original", () => {
    const parsed = parseDeckText("3 Jinx, Demolitionist", testIndex(), NOW);
    const leftover = parsed.leftovers[0];
    expect(leftover).toBeDefined();
    if (!leftover) return;

    const next = applyLeftoverPick(parsed.stored, leftover, jinxDemoOgn.id);
    expect(parsed.stored.main).toEqual([]);
    expect(next.main).toEqual([{ cardId: jinxDemoOgn.id, quantity: 3 }]);

    const runes = applyLeftoverPick(
      parsed.stored,
      { ...leftover, section: "runes", qty: 6 },
      furyRune.id,
    );
    expect(runes.runes).toEqual([{ cardId: furyRune.id, quantity: 6 }]);

    const legend = applyLeftoverPick(
      parsed.stored,
      { ...leftover, section: "legend", qty: 1 },
      looseCannon.id,
    );
    expect(legend.legendId).toBe(looseCannon.id);

    const champ = applyLeftoverPick(
      parsed.stored,
      { ...leftover, section: "champion", qty: 1 },
      jinxRebel.id,
    );
    expect(champ.chosenChampionId).toBe(jinxRebel.id);

    const bfs = applyLeftoverPick(
      parsed.stored,
      { ...leftover, section: "battlefields", qty: 1 },
      altarToUnity.id,
    );
    expect(bfs.battlefieldIds).toEqual([altarToUnity.id]);
  });

  it("labels candidates as name (SET #collector[ variant]) and drops the leftover after a pick", () => {
    const parsed = parseDeckText(
      "3 Jinx, Demolitionist\n2 Siphon Power",
      testIndex(),
      NOW,
    );
    const leftover = parsed.leftovers[0];
    expect(leftover?.reason).toBe("ambiguous");
    expect(leftover?.candidates?.[0]).toBeDefined();
    if (!leftover?.candidates?.[0]) return;

    expect(
      formatImportCandidateLabel(leftover, leftover.candidates[0], testIndex()),
    ).toBe("Jinx, Demolitionist (OGN #30)");
    expect(
      formatImportCandidateLabel(
        leftover,
        { id: jinxAlt.id, set_id: "OGN", variant: "a" },
        testIndex(),
      ),
    ).toBe("Jinx, Demolitionist (OGN #30 a)");

    const stored = applyLeftoverPick(parsed.stored, leftover, jinxDemoOgn.id);
    const leftovers = parsed.leftovers.filter((row) => row !== leftover);
    expect(leftovers).toEqual([]);
    expect(stored.main).toEqual([
      { cardId: siphonPower.id, quantity: 2 },
      { cardId: jinxDemoOgn.id, quantity: 3 },
    ]);
  });
});

describe("parseDeckJson", () => {
  it("rejects collection JSON (owned[] + schemaVersion) as corrupt", () => {
    expect(
      parseDeckJson(
        JSON.stringify({
          schemaVersion: 1,
          updatedAt: NOW,
          owned: [{ cardId: jinxDemoOgn.id, quantity: 2 }],
        }),
      ),
    ).toEqual({ ok: false, reason: "corrupt" });
  });

  it("accepts a StoredDeck payload", () => {
    const stored = toStoredDeck(happyPathDeck());
    expect(parseDeckJson(JSON.stringify(stored))).toEqual({
      ok: true,
      stored,
    });
  });

  it("projects ids from a hydrated toJson-shaped object", () => {
    const deck = {
      ...emptyDeck("Legal Jinx"),
      updatedAt: NOW,
      legend: looseCannon,
      chosenChampion: jinxRebel,
      main: [
        { card: siphonPower, quantity: 2 },
        { card: hextech, quantity: 1 },
      ],
      runes: [{ card: furyRune, quantity: 6 }],
      battlefields: [altarToUnity],
      notes: "Aggro plan",
    };
    const raw = toJson(deck);
    const parsedJson: unknown = JSON.parse(raw);
    expect(isHydratedDeckExport(parsedJson)).toBe(true);
    expect(isHydratedDeckExport(toStoredDeck(deck))).toBe(false);

    const result = parseDeckJson(raw);
    expect(result).toEqual({ ok: true, stored: toStoredDeck(deck) });
  });

  it("rejects invalid JSON and unknown shapes", () => {
    expect(parseDeckJson("{")).toEqual({ ok: false, reason: "corrupt" });
    expect(parseDeckJson("{}")).toEqual({ ok: false, reason: "corrupt" });
  });
});
