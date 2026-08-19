import { normalizeCardName } from "@/lib/card";
import { hydrateDeck } from "@/lib/storage";
import type { Card } from "@/types/card";
import type { CardIndex, Deck, DeckEntry, DeckZone, StoredDeck } from "@/types/deck";

export interface CompareRow {
  zone: DeckZone;
  name: string;
  qtyA: number;
  qtyB: number;
}

const ZONE_ORDER: DeckZone[] = [
  "legend",
  "champion",
  "main",
  "runes",
  "battlefields",
];

interface NamedQty {
  name: string;
  qty: number;
}

function addQty(
  map: Map<string, NamedQty>,
  name: string,
  qty: number,
): void {
  const key = normalizeCardName(name);
  const prev = map.get(key);
  if (prev) prev.qty += qty;
  else map.set(key, { name, qty });
}

function slotQty(card: Card | null): Map<string, NamedQty> {
  const map = new Map<string, NamedQty>();
  if (card) addQty(map, card.name, 1);
  return map;
}

function entriesQty(entries: DeckEntry[]): Map<string, NamedQty> {
  const map = new Map<string, NamedQty>();
  for (const entry of entries) addQty(map, entry.card.name, entry.quantity);
  return map;
}

function cardsQty(cards: Card[]): Map<string, NamedQty> {
  const map = new Map<string, NamedQty>();
  for (const card of cards) addQty(map, card.name, 1);
  return map;
}

function zoneQty(deck: Deck, zone: DeckZone): Map<string, NamedQty> {
  switch (zone) {
    case "legend":
      return slotQty(deck.legend);
    case "champion":
      return slotQty(deck.chosenChampion);
    case "main":
      return entriesQty(deck.main);
    case "runes":
      return entriesQty(deck.runes);
    case "battlefields":
      return cardsQty(deck.battlefields);
  }
}

function diffZone(
  zone: DeckZone,
  a: Map<string, NamedQty>,
  b: Map<string, NamedQty>,
): CompareRow[] {
  const keys = new Set([...a.keys(), ...b.keys()]);
  const rows: CompareRow[] = [];
  for (const key of keys) {
    const left = a.get(key);
    const right = b.get(key);
    const qtyA = left?.qty ?? 0;
    const qtyB = right?.qty ?? 0;
    if (qtyA === qtyB) continue;
    rows.push({
      zone,
      name: left?.name ?? right?.name ?? key,
      qtyA,
      qtyB,
    });
  }
  rows.sort((x, y) => x.name.localeCompare(y.name));
  return rows;
}

/** Name-qty diffs only. Reprints roll up by normalizeCardName. */
export function compareDecks(a: Deck, b: Deck): CompareRow[] {
  return ZONE_ORDER.flatMap((zone) =>
    diffZone(zone, zoneQty(a, zone), zoneQty(b, zone)),
  );
}

export function compareStored(
  a: StoredDeck,
  b: StoredDeck,
  index: CardIndex,
): CompareRow[] {
  return compareDecks(hydrateDeck(a, index), hydrateDeck(b, index));
}
