import type { Card } from "@/types/card";

export interface StoredWishlist {
  schemaVersion: 1;
  updatedAt: string;
  wanted: { cardId: string; quantity: number }[];
}

export interface WishlistIndex {
  byId: Map<string, number>;
  byName: Map<string, number>;
}

export interface WishlistEntry {
  card: Card;
  quantity: number;
}

export const MAX_WANTED_QTY = 99;
export const WISHLIST_SCHEMA_VERSION = 1 as const;
