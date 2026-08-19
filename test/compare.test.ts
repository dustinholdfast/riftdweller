import { describe, expect, it } from "vitest";
import { compareDecks, compareStored } from "@/lib/compare";
import { emptyDeck } from "@/lib/deck";
import { indexCards } from "@/lib/cardPool";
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

const otherLegend = makeCard({
  id: "ogn-legend-other",
  name: "The Boss",
  type: "Legend",
  faction: "mind",
  domains: ["Mind"],
});

describe("compareDecks", () => {
  it("returns no rows when decks match by normalized name and qty", () => {
    const a = happyPathDeck();
    const b = happyPathDeck({
      id: "other",
      name: "Copy",
      main: a.main.map((e) => ({ ...e })),
    });
    expect(compareDecks(a, b)).toEqual([]);
  });

  it("omits matching names even when reprint ids differ", () => {
    const a = {
      ...emptyDeck("A"),
      main: [{ card: jinxDemoOgn, quantity: 3 }],
    };
    const b = {
      ...emptyDeck("B"),
      main: [{ card: jinxDemoVen, quantity: 3 }],
    };
    expect(compareDecks(a, b)).toEqual([]);
  });

  it("diffs main qty and only-in-A / only-in-B names", () => {
    const a = {
      ...emptyDeck("A"),
      main: [
        { card: jinxDemoOgn, quantity: 3 },
        { card: siphonPower, quantity: 2 },
      ],
    };
    const b = {
      ...emptyDeck("B"),
      main: [
        { card: jinxDemoVen, quantity: 1 },
        {
          card: makeCard({
            id: "ogn-gear-hex",
            name: "Hextech Converter",
            type: "Gear",
          }),
          quantity: 2,
        },
      ],
    };

    expect(compareDecks(a, b)).toEqual([
      {
        zone: "main",
        name: "Hextech Converter",
        qtyA: 0,
        qtyB: 2,
      },
      {
        zone: "main",
        name: "Jinx, Demolitionist",
        qtyA: 3,
        qtyB: 1,
      },
      {
        zone: "main",
        name: "Siphon Power",
        qtyA: 2,
        qtyB: 0,
      },
    ]);
  });

  it("treats spaced/cased names as the same card", () => {
    const spaced = makeCard({
      ...jinxDemoOgn,
      id: "spaced-jinx",
      name: "  JINX,   Demolitionist ",
    });
    const a = {
      ...emptyDeck("A"),
      main: [{ card: jinxDemoOgn, quantity: 2 }],
    };
    const b = {
      ...emptyDeck("B"),
      main: [{ card: spaced, quantity: 1 }],
    };
    expect(compareDecks(a, b)).toEqual([
      { zone: "main", name: "Jinx, Demolitionist", qtyA: 2, qtyB: 1 },
    ]);
  });

  it("diffs legend, champion, runes, and battlefields", () => {
    const a = {
      ...emptyDeck("A"),
      legend: looseCannon,
      chosenChampion: jinxRebel,
      runes: [
        { card: furyRune, quantity: 8 },
        { card: calmRune, quantity: 4 },
      ],
      battlefields: [altarToUnity, aspirantsClimb],
    };
    const b = {
      ...emptyDeck("B"),
      legend: otherLegend,
      chosenChampion: null,
      runes: [{ card: furyRune, quantity: 12 }],
      battlefields: [aspirantsClimb, backAlleyBar],
    };

    expect(compareDecks(a, b)).toEqual([
      { zone: "legend", name: "Loose Cannon", qtyA: 1, qtyB: 0 },
      { zone: "legend", name: "The Boss", qtyA: 0, qtyB: 1 },
      { zone: "champion", name: "Jinx, Rebel", qtyA: 1, qtyB: 0 },
      { zone: "runes", name: "Calm Rune", qtyA: 4, qtyB: 0 },
      { zone: "runes", name: "Fury Rune", qtyA: 8, qtyB: 12 },
      { zone: "battlefields", name: "Altar to Unity", qtyA: 1, qtyB: 0 },
      { zone: "battlefields", name: "Back-Alley Bar", qtyA: 0, qtyB: 1 },
    ]);
  });

  it("orders rows by zone then name", () => {
    const a = {
      ...emptyDeck("A"),
      legend: looseCannon,
      main: [{ card: siphonPower, quantity: 1 }],
      runes: [{ card: furyRune, quantity: 1 }],
    };
    const b = emptyDeck("B");
    expect(compareDecks(a, b).map((row) => row.zone)).toEqual([
      "legend",
      "main",
      "runes",
    ]);
  });

  it("returns no rows for two empty decks", () => {
    expect(compareDecks(emptyDeck("A"), emptyDeck("B"))).toEqual([]);
  });
});

describe("compareStored", () => {
  it("hydrates then diffs by name", () => {
    const a = toStoredDeck({
      ...emptyDeck("A"),
      legend: looseCannon,
      main: [{ card: jinxDemoOgn, quantity: 3 }],
    });
    const b = toStoredDeck({
      ...emptyDeck("B"),
      legend: looseCannon,
      main: [{ card: jinxDemoVen, quantity: 1 }],
    });
    const index = indexCards([looseCannon, jinxDemoOgn, jinxDemoVen]);
    expect(compareStored(a, b, index)).toEqual([
      { zone: "main", name: "Jinx, Demolitionist", qtyA: 3, qtyB: 1 },
    ]);
  });
});
