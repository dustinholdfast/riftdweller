import {
  isNonConstructed,
  mainNameCounts,
  normalizeCardName,
} from "@/lib/card";
import { newId } from "@/lib/id";
import {
  BATTLEFIELD_MAX,
  CHOSEN_COUNTS_TOWARD_MAIN,
  MAIN_DECK_SIZE,
  MAX_COPIES_BY_NAME,
  RUNE_DECK_SIZE,
  type Deck,
} from "@/types/deck";
import type { Card } from "@/types/card";

export interface AddCardResult {
  ok: boolean;
  deck: Deck;
  reason?: string;
}

function nowIso(): string {
  return new Date().toISOString();
}

export function emptyDeck(name = "Untitled Deck"): Deck {
  const now = nowIso();
  return {
    id: newId(),
    name,
    legend: null,
    chosenChampion: null,
    main: [],
    runes: [],
    battlefields: [],
    createdAt: now,
    updatedAt: now,
  };
}

/** Import/share confirm predicate — any zone card, not `dirty` or notes. */
export function isHydratedDraftNonEmpty(deck: Deck): boolean {
  return Boolean(
    deck.legend ||
      deck.chosenChampion ||
      deck.main.length ||
      deck.runes.length ||
      deck.battlefields.length,
  );
}

export function mainCountForLimit(
  deck: Deck,
  chosenCountsTowardMain = CHOSEN_COUNTS_TOWARD_MAIN,
): number {
  const mainQty = deck.main.reduce((n, e) => n + e.quantity, 0);
  return mainQty + (chosenCountsTowardMain && deck.chosenChampion ? 1 : 0);
}

/** Slots left in Main before hitting the 40-count rule. The only add-gate for a new name. */
export function mainSlotsRemaining(
  deck: Deck,
  chosenCountsTowardMain = CHOSEN_COUNTS_TOWARD_MAIN,
): number {
  return MAIN_DECK_SIZE - mainCountForLimit(deck, chosenCountsTowardMain);
}

/** One progress string. Default: sum(main)/40. Flag true: (main+champ)/40. */
export function mainProgressLabel(
  deck: Deck,
  chosenCountsTowardMain = CHOSEN_COUNTS_TOWARD_MAIN,
): string {
  const n = chosenCountsTowardMain
    ? mainCountForLimit(deck, true)
    : deck.main.reduce((s, e) => s + e.quantity, 0);
  return `${n} / ${MAIN_DECK_SIZE}`;
}

export function addCardToDeck(
  deck: Deck,
  card: Card,
  opts?: { chosenCountsTowardMain?: boolean; quantity?: number },
): AddCardResult {
  const chosenCounts = opts?.chosenCountsTowardMain ?? CHOSEN_COUNTS_TOWARD_MAIN;
  const qty = opts?.quantity ?? 1;
  if (qty < 1) {
    return { ok: false, deck, reason: "Quantity must be at least 1." };
  }
  if (isNonConstructed(card)) {
    return {
      ok: false,
      deck,
      reason: `${card.name} is not legal in constructed.`,
    };
  }

  switch (card.type) {
    case "Legend":
      return { ok: true, deck: { ...deck, legend: card, updatedAt: nowIso() } };
    case "Rune":
      return addRune(deck, card, qty);
    case "Battlefield":
      return addBattlefield(deck, card);
    case "Unit":
    case "Spell":
    case "Gear":
      return addMain(deck, card, qty, chosenCounts);
    default:
      return {
        ok: false,
        deck,
        reason: `${card.name} cannot be added to a deck.`,
      };
  }
}

function addRune(deck: Deck, card: Card, qty: number): AddCardResult {
  const current = deck.runes.reduce((n, e) => n + e.quantity, 0);
  if (current + qty > RUNE_DECK_SIZE) {
    return { ok: false, deck, reason: "Rune Deck is full (12)." };
  }
  const key = normalizeCardName(card.name);
  const idx = deck.runes.findIndex(
    (e) => normalizeCardName(e.card.name) === key,
  );
  const runes =
    idx >= 0
      ? deck.runes.map((e, i) =>
          i === idx ? { ...e, quantity: e.quantity + qty } : e,
        )
      : [...deck.runes, { card, quantity: qty }];
  return { ok: true, deck: { ...deck, runes, updatedAt: nowIso() } };
}

function addBattlefield(deck: Deck, card: Card): AddCardResult {
  const key = normalizeCardName(card.name);
  if (deck.battlefields.some((bf) => normalizeCardName(bf.name) === key)) {
    return {
      ok: false,
      deck,
      reason: `${card.name} is already in Battlefields.`,
    };
  }
  if (deck.battlefields.length >= BATTLEFIELD_MAX) {
    return { ok: false, deck, reason: "At most 3 Battlefields." };
  }
  return {
    ok: true,
    deck: {
      ...deck,
      battlefields: [...deck.battlefields, card],
      updatedAt: nowIso(),
    },
  };
}

function addMain(
  deck: Deck,
  card: Card,
  qty: number,
  chosenCountsTowardMain: boolean,
): AddCardResult {
  const key = normalizeCardName(card.name);
  const nameQty = mainNameCounts(deck).get(key) ?? 0;
  if (nameQty + qty > MAX_COPIES_BY_NAME) {
    return {
      ok: false,
      deck,
      reason: `At most ${MAX_COPIES_BY_NAME} copies of ${card.name}.`,
    };
  }
  if (mainSlotsRemaining(deck, chosenCountsTowardMain) < qty) {
    return { ok: false, deck, reason: "Main Deck is full (40)." };
  }
  const idx = deck.main.findIndex(
    (e) => normalizeCardName(e.card.name) === key,
  );
  const main =
    idx >= 0
      ? deck.main.map((e, i) =>
          i === idx ? { ...e, quantity: e.quantity + qty } : e,
        )
      : [...deck.main, { card, quantity: qty }];
  return { ok: true, deck: { ...deck, main, updatedAt: nowIso() } };
}
