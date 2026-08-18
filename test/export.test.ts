import { describe, expect, it } from "vitest";
import { emptyDeck } from "@/lib/deck";
import { exportFilename, toJson, toText } from "@/lib/export";
import {
  altarToUnity,
  aspirantsClimb,
  backAlleyBar,
  calmRune,
  furyRune,
  jinxDemoOgn,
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

function sampleDeck() {
  return {
    ...emptyDeck("Legal Jinx"),
    updatedAt: "2026-08-18T00:00:00.000Z",
    legend: looseCannon,
    chosenChampion: jinxRebel,
    main: [
      { card: siphonPower, quantity: 2 },
      { card: hextech, quantity: 1 },
      { card: jinxDemoOgn, quantity: 3 },
    ],
    runes: [
      { card: furyRune, quantity: 6 },
      { card: calmRune, quantity: 6 },
    ],
    battlefields: [altarToUnity, aspirantsClimb, backAlleyBar],
    notes: "Aggro plan",
  };
}

describe("toText", () => {
  it("emits qty<space>name lines and zone sections", () => {
    const text = toText(sampleDeck());

    expect(text).toContain("3 Jinx, Demolitionist");
    expect(text).toContain("2 Siphon Power");
    expect(text).toContain("1 Hextech Converter");
    expect(text).toContain("6 Fury Rune");
    expect(text).not.toContain("×");
    expect(text).not.toContain("Jinx, Demolitionist ×");

    expect(text).toMatch(/^# Legal Jinx\n# Updated 2026-08-18T00:00:00.000Z\n/u);
    expect(text).toContain("// Legend\nLoose Cannon\n");
    expect(text).toContain("// Chosen Champion\nJinx, Rebel\n");
    expect(text).toContain("// Main Deck (6)\n");
    expect(text).toContain("// Rune Deck (12)\n");
    expect(text).toContain("// Battlefields\nAltar to Unity\nAspirant's Climb\nBack-Alley Bar\n");
    expect(text).toContain("// Notes\nAggro plan\n");
  });

  it("sorts Main by type then name", () => {
    const text = toText(sampleDeck());
    const main = text.split("// Main Deck (6)\n")[1]?.split("\n\n")[0] ?? "";
    expect(main).toBe(
      "3 Jinx, Demolitionist\n2 Siphon Power\n1 Hextech Converter",
    );
  });

  it("omits empty legend/champion lines and notes", () => {
    const text = toText(emptyDeck());
    expect(text).toContain("// Legend\n\n// Chosen Champion\n\n// Main Deck (0)\n");
    expect(text).not.toContain("// Notes");
  });
});

describe("toJson", () => {
  it("serializes the hydrated deck and strips blur data", () => {
    const deck = {
      ...sampleDeck(),
      main: [
        {
          card: {
            ...jinxDemoOgn,
            extras: { image_blur_data_url: "data:image/jpeg;base64,xxx" },
          },
          quantity: 3,
        },
      ],
    };
    const json = toJson(deck);
    const parsed = JSON.parse(json) as {
      name: string;
      legend: { name: string };
      chosenChampion: { name: string };
      main: { card: { name: string; extras?: Record<string, unknown> }; quantity: number }[];
    };

    expect(json).not.toContain("image_blur_data_url");
    expect(parsed.name).toBe("Legal Jinx");
    expect(parsed.legend.name).toBe("Loose Cannon");
    expect(parsed.chosenChampion.name).toBe("Jinx, Rebel");
    expect(parsed.main[0]).toMatchObject({
      quantity: 3,
      card: { name: "Jinx, Demolitionist" },
    });
    expect(parsed.main[0]?.card.extras).toEqual({});
  });
});

describe("exportFilename", () => {
  it("sanitizes the deck name", () => {
    expect(exportFilename("Jinx / Aggro?", "txt")).toBe("Jinx Aggro.txt");
    expect(exportFilename("   ", "json")).toBe("deck.json");
  });
});
