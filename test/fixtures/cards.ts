import { stubCard } from "@/lib/card";
import { emptyDeck } from "@/lib/deck";
import type { Card } from "@/types/card";
import type { Deck, DeckEntry } from "@/types/deck";

export function makeCard(
  partial: Partial<Card> & Pick<Card, "id" | "name" | "type">,
): Card {
  return {
    set_id: "OGN",
    collector_number: 0,
    variant: "",
    rarity: "common",
    faction: null,
    domains: [],
    orientation: "portrait",
    stats: null,
    image: null,
    image_thumb: null,
    is_banned: false,
    ...partial,
  };
}

export const looseCannon = makeCard({
  id: "ogn-301-298",
  name: "Loose Cannon",
  type: "Legend",
  faction: "fury",
  domains: ["Chaos", "Fury"],
  collector_number: 301,
});

export const jinxRebel = makeCard({
  id: "ogn-031-298",
  name: "Jinx, Rebel",
  type: "Unit",
  faction: "fury",
  domains: ["Fury"],
  collector_number: 31,
  stats: { energy: 2, might: 2, power: 1 },
});

export const jinxDemoOgn = makeCard({
  id: "ogn-030-298",
  name: "Jinx, Demolitionist",
  type: "Unit",
  faction: "fury",
  domains: ["Fury"],
  collector_number: 30,
  stats: { energy: 3, might: 4, power: 1 },
});

export const jinxDemoVen = makeCard({
  id: "ven-168-166",
  name: "Jinx, Demolitionist",
  set_id: "VEN",
  type: "Unit",
  faction: "fury",
  domains: ["Fury"],
  collector_number: 168,
  stats: { energy: 3, might: 4, power: 1 },
});

export const furyRune = makeCard({
  id: "ogn-r-fury",
  name: "Fury Rune",
  type: "Rune",
  faction: "fury",
  domains: ["Fury"],
});

export const calmRune = makeCard({
  id: "ogn-r-calm",
  name: "Calm Rune",
  type: "Rune",
  faction: "calm",
  domains: ["Calm"],
});

export const altarToUnity = makeCard({
  id: "ogn-bf-altar",
  name: "Altar to Unity",
  type: "Battlefield",
  faction: "colorless",
  domains: ["Colorless"],
});

export const aspirantsClimb = makeCard({
  id: "ogn-bf-climb",
  name: "Aspirant's Climb",
  type: "Battlefield",
  faction: "colorless",
  domains: ["Colorless"],
});

export const backAlleyBar = makeCard({
  id: "ogn-bf-bar",
  name: "Back-Alley Bar",
  type: "Battlefield",
  faction: "colorless",
  domains: ["Colorless"],
});

export const siphonPower = makeCard({
  id: "ogn-siphon",
  name: "Siphon Power",
  type: "Spell",
  faction: "mind",
  domains: ["Mind", "Order"],
});

export const tokenBuff = makeCard({
  id: "unl-t04",
  name: "Buff",
  set_id: "UNL",
  type: null,
  variant: "t04",
  faction: "colorless",
  domains: ["Colorless"],
});

export const recruitNx = makeCard({
  id: "ogn-272-298",
  name: "Recruit (NX)",
  type: "Unit",
  faction: "colorless",
  domains: ["Colorless"],
  collector_number: 272,
});

export const ognSprite = makeCard({
  id: "ogn-274-298",
  name: "Sprite",
  type: "Unit",
  faction: "colorless",
  domains: ["Colorless"],
  collector_number: 274,
});

export const bannedJinx = makeCard({
  ...jinxDemoOgn,
  id: "ogn-030-banned",
  is_banned: true,
});

export const hydrationStub = stubCard("missing-ogn-999");

export function fillerUnits(count: number): DeckEntry[] {
  const entries: DeckEntry[] = [];
  let left = count;
  let i = 0;
  while (left > 0) {
    const quantity = Math.min(3, left);
    entries.push({
      card: makeCard({
        id: `filler-${i}`,
        name: `Filler ${i}`,
        type: "Unit",
        faction: "fury",
        domains: ["Fury"],
      }),
      quantity,
    });
    left -= quantity;
    i += 1;
  }
  return entries;
}

export function happyPathDeck(overrides: Partial<Deck> = {}): Deck {
  return {
    ...emptyDeck("Legal Jinx"),
    legend: looseCannon,
    chosenChampion: jinxRebel,
    main: fillerUnits(40),
    runes: [{ card: furyRune, quantity: 12 }],
    battlefields: [altarToUnity, aspirantsClimb, backAlleyBar],
    ...overrides,
  };
}
