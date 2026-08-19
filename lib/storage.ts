import { stubCard } from "@/lib/card";
import type { Card } from "@/types/card";
import type { StoredCollection } from "@/types/collection";
import type { CardIndex, Deck, StoredDeck } from "@/types/deck";
import type { StoredWishlist } from "@/types/wishlist";

export const SAVED_DECKS_KEY = "riftdweller:decks:v1";
export const DRAFT_KEY = "riftdweller:draft:v1";
export const COLLECTION_KEY = "riftdweller:collection:v1";
export const WISHLIST_KEY = "riftdweller:wishlist:v1";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function localStore(): Storage | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function isQtyEntry(
  value: unknown,
): value is { cardId: string; quantity: number } {
  if (!isRecord(value)) return false;
  return typeof value.cardId === "string" && typeof value.quantity === "number";
}

export function isStoredDeck(value: unknown): value is StoredDeck {
  if (!isRecord(value)) return false;
  if (value.schemaVersion !== 1) return false;
  if (typeof value.id !== "string" || typeof value.name !== "string") {
    return false;
  }
  if (typeof value.createdAt !== "string" || typeof value.updatedAt !== "string") {
    return false;
  }
  if (value.legendId != null && typeof value.legendId !== "string") return false;
  if (value.chosenChampionId != null && typeof value.chosenChampionId !== "string") {
    return false;
  }
  if (!Array.isArray(value.main) || !value.main.every(isQtyEntry)) return false;
  if (!Array.isArray(value.runes) || !value.runes.every(isQtyEntry)) return false;
  if (
    !Array.isArray(value.battlefieldIds) ||
    !value.battlefieldIds.every((id) => typeof id === "string")
  ) {
    return false;
  }
  if (value.notes != null && typeof value.notes !== "string") return false;
  return true;
}

export function toStoredDeck(deck: Deck): StoredDeck {
  const stored: StoredDeck = {
    schemaVersion: 1,
    id: deck.id,
    name: deck.name,
    createdAt: deck.createdAt,
    updatedAt: deck.updatedAt,
    legendId: deck.legend?.id ?? null,
    chosenChampionId: deck.chosenChampion?.id ?? null,
    main: deck.main.map((e) => ({ cardId: e.card.id, quantity: e.quantity })),
    runes: deck.runes.map((e) => ({ cardId: e.card.id, quantity: e.quantity })),
    battlefieldIds: deck.battlefields.map((card) => card.id),
  };
  if (deck.notes !== undefined) stored.notes = deck.notes;
  return stored;
}

export function hydrateDeck(stored: StoredDeck, index: CardIndex): Deck {
  const resolve = (id: string): Card => index.byId.get(id) ?? stubCard(id);
  const deck: Deck = {
    id: stored.id,
    name: stored.name,
    legend: stored.legendId ? resolve(stored.legendId) : null,
    chosenChampion: stored.chosenChampionId
      ? resolve(stored.chosenChampionId)
      : null,
    main: stored.main.map((e) => ({
      card: resolve(e.cardId),
      quantity: e.quantity,
    })),
    runes: stored.runes.map((e) => ({
      card: resolve(e.cardId),
      quantity: e.quantity,
    })),
    battlefields: stored.battlefieldIds.map(resolve),
    createdAt: stored.createdAt,
    updatedAt: stored.updatedAt,
  };
  if (stored.notes !== undefined) deck.notes = stored.notes;
  return deck;
}

export function readSavedDecks(): StoredDeck[] {
  const raw = localStore()?.getItem(SAVED_DECKS_KEY);
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isStoredDeck);
  } catch {
    return [];
  }
}

export function writeSavedDecks(decks: StoredDeck[]): void {
  const store = localStore();
  if (!store) return;
  try {
    store.setItem(SAVED_DECKS_KEY, JSON.stringify(decks));
  } catch {
    // quota / private mode — leave in-memory state as the source of truth
  }
}

export function readDraft(): StoredDeck | null {
  const raw = localStore()?.getItem(DRAFT_KEY);
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    return isStoredDeck(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export function writeDraft(deck: StoredDeck): void {
  const store = localStore();
  if (!store) return;
  try {
    store.setItem(DRAFT_KEY, JSON.stringify(deck));
  } catch {
    // quota / private mode
  }
}

export type CollectionRead =
  | { status: "ok"; value: StoredCollection }
  | { status: "missing" }
  | { status: "corrupt" }
  | { status: "unsupported"; raw: string };

export function isStoredCollection(value: unknown): value is StoredCollection {
  if (!isRecord(value)) return false;
  if (value.schemaVersion !== 1) return false;
  if (typeof value.updatedAt !== "string") return false;
  if (!Array.isArray(value.owned)) return false;
  return value.owned.every((entry) => {
    if (!isRecord(entry)) return false;
    if (typeof entry.cardId !== "string") return false;
    if (typeof entry.quantity !== "number") return false;
    return (
      Number.isFinite(entry.quantity) &&
      Number.isInteger(entry.quantity) &&
      entry.quantity >= 1
    );
  });
}

export function readCollection(): CollectionRead {
  const raw = localStore()?.getItem(COLLECTION_KEY);
  if (!raw) return { status: "missing" };
  try {
    const parsed: unknown = JSON.parse(raw);
    if (isStoredCollection(parsed)) return { status: "ok", value: parsed };
    if (
      isRecord(parsed) &&
      typeof parsed.schemaVersion === "number" &&
      parsed.schemaVersion !== 1
    ) {
      return { status: "unsupported", raw };
    }
    return { status: "corrupt" };
  } catch {
    return { status: "corrupt" };
  }
}

export function writeCollection(col: StoredCollection): boolean {
  const store = localStore();
  if (!store) return false;
  try {
    store.setItem(COLLECTION_KEY, JSON.stringify(col));
    return true;
  } catch {
    return false;
  }
}

export type WishlistRead =
  | { status: "ok"; value: StoredWishlist }
  | { status: "missing" }
  | { status: "corrupt" }
  | { status: "unsupported"; raw: string };

export function isStoredWishlist(value: unknown): value is StoredWishlist {
  if (!isRecord(value)) return false;
  if (value.schemaVersion !== 1) return false;
  if (typeof value.updatedAt !== "string") return false;
  if (!Array.isArray(value.wanted)) return false;
  return value.wanted.every((entry) => {
    if (!isRecord(entry)) return false;
    if (typeof entry.cardId !== "string") return false;
    if (typeof entry.quantity !== "number") return false;
    return (
      Number.isFinite(entry.quantity) &&
      Number.isInteger(entry.quantity) &&
      entry.quantity >= 1
    );
  });
}

export function readWishlist(): WishlistRead {
  const raw = localStore()?.getItem(WISHLIST_KEY);
  if (!raw) return { status: "missing" };
  try {
    const parsed: unknown = JSON.parse(raw);
    if (isStoredWishlist(parsed)) return { status: "ok", value: parsed };
    if (
      isRecord(parsed) &&
      typeof parsed.schemaVersion === "number" &&
      parsed.schemaVersion !== 1
    ) {
      return { status: "unsupported", raw };
    }
    return { status: "corrupt" };
  } catch {
    return { status: "corrupt" };
  }
}

export function writeWishlist(list: StoredWishlist): boolean {
  const store = localStore();
  if (!store) return false;
  try {
    store.setItem(WISHLIST_KEY, JSON.stringify(list));
    return true;
  } catch {
    return false;
  }
}
