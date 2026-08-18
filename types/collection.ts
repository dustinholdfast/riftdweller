import type { Card } from "@/types/card";

export interface StoredCollection {
  schemaVersion: 1;
  updatedAt: string;
  owned: { cardId: string; quantity: number }[];
}

export interface CollectionIndex {
  byId: Map<string, number>;
  byName: Map<string, number>;
}

export interface CollectionEntry {
  card: Card;
  quantity: number;
}

export const MAX_OWNED_QTY = 99;
export const MAX_NAMED_OWNED_SHORT = 8;
export const COLLECTION_SCHEMA_VERSION = 1 as const;
