import { normalizeCardName, stubCard } from "@/lib/card";
import type { CardIndex } from "@/types/deck";
import type {
  StoredWishlist,
  WishlistEntry,
  WishlistIndex,
} from "@/types/wishlist";
import { MAX_WANTED_QTY } from "@/types/wishlist";

export function emptyStoredWishlist(
  now = new Date().toISOString(),
): StoredWishlist {
  return { schemaVersion: 1, updatedAt: now, wanted: [] };
}

export function emptyWishlistIndex(): WishlistIndex {
  return { byId: new Map(), byName: new Map() };
}

/** Empty wishlist is not tracking — hide badges. */
export function isTracking(wanted: unknown[]): boolean {
  return wanted.length > 0;
}

export function wishedByName(index: WishlistIndex, name: string): number {
  return index.byName.get(normalizeCardName(name)) ?? 0;
}

export function wishedById(index: WishlistIndex, cardId: string): number {
  return index.byId.get(cardId) ?? 0;
}

export function buildWishlistIndex(entries: WishlistEntry[]): WishlistIndex {
  const byId = new Map<string, number>();
  const byName = new Map<string, number>();
  for (const entry of entries) {
    if (entry.quantity < 1) continue;
    byId.set(entry.card.id, (byId.get(entry.card.id) ?? 0) + entry.quantity);
    const key = normalizeCardName(entry.card.name);
    byName.set(key, (byName.get(key) ?? 0) + entry.quantity);
  }
  return { byId, byName };
}

export function hydrateWishlist(
  stored: StoredWishlist,
  cardIndex: CardIndex,
): WishlistEntry[] {
  return stored.wanted
    .filter((e) => Number.isFinite(e.quantity) && e.quantity >= 1)
    .map((e) => ({
      card: cardIndex.byId.get(e.cardId) ?? stubCard(e.cardId),
      quantity: e.quantity,
    }));
}

export function setWantedQuantity(
  wanted: { cardId: string; quantity: number }[],
  cardId: string,
  qty: number,
): { cardId: string; quantity: number }[] {
  const without = wanted.filter((e) => e.cardId !== cardId);
  if (!Number.isFinite(qty)) return without;
  const next = Math.min(MAX_WANTED_QTY, Math.floor(qty));
  if (!Number.isInteger(next) || next < 1) return without;
  return [...without, { cardId, quantity: next }];
}

export function wasClamped(requested: number): boolean {
  return Number.isFinite(requested) && requested > MAX_WANTED_QTY;
}
