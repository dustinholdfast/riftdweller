import { del, get, set } from "idb-keyval";
import { fetchAllCards, listCards } from "@/lib/api";
import { normalizeCardName } from "@/lib/card";
import {
  CARD_CACHE_KEY,
  CARD_CACHE_TTL_MS,
} from "@/lib/constants";
import type { Card } from "@/types/card";
import type { CardIndex } from "@/types/deck";

export { CARD_CACHE_KEY, CARD_CACHE_TTL_MS };

export interface CardCacheRecord {
  version: 1;
  fetchedAt: string;
  totalCount: number;
  source: "proxy";
  cards: Card[];
}

export interface CardCacheMeta {
  fetchedAt: string;
  totalCount: number;
  stale: boolean;
}

export interface CardPoolState {
  cards: Card[];
  ready: boolean;
  refreshing: boolean;
  blocking: boolean;
}

const emptyPoolState = (): CardPoolState => ({
  cards: [],
  ready: false,
  refreshing: false,
  blocking: false,
});

let poolState: CardPoolState = emptyPoolState();
const poolListeners = new Set<() => void>();

export function getCardPoolState(): CardPoolState {
  return poolState;
}

export function subscribeCardPool(listener: () => void): () => void {
  poolListeners.add(listener);
  return () => {
    poolListeners.delete(listener);
  };
}

export function setCardPoolState(patch: Partial<CardPoolState>): void {
  poolState = { ...poolState, ...patch };
  for (const listener of poolListeners) listener();
}

export function resetCardPoolState(): void {
  poolState = emptyPoolState();
  for (const listener of poolListeners) listener();
}

export function setPool(cards: Card[]): void {
  setCardPoolState({ cards });
}

export function setReady(ready: boolean): void {
  setCardPoolState({ ready });
}

export function setRefreshing(refreshing: boolean): void {
  setCardPoolState({ refreshing });
}

export function setBlocking(blocking: boolean): void {
  setCardPoolState({ blocking });
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function asCacheRecord(value: unknown): CardCacheRecord | null {
  if (!isRecord(value)) return null;
  if (value.version !== 1) return null;
  if (typeof value.fetchedAt !== "string") return null;
  if (typeof value.totalCount !== "number" || !Number.isFinite(value.totalCount)) {
    return null;
  }
  if (value.source !== "proxy") return null;
  if (!Array.isArray(value.cards)) return null;
  return {
    version: 1,
    fetchedAt: value.fetchedAt,
    totalCount: value.totalCount,
    source: "proxy",
    cards: value.cards as Card[],
  };
}

function stripBlur(card: Card): Card {
  if (!card.extras || !("image_blur_data_url" in card.extras)) return card;
  const extras = { ...card.extras };
  delete extras.image_blur_data_url;
  if (Object.keys(extras).length === 0) {
    const next = { ...card };
    delete next.extras;
    return next;
  }
  return { ...card, extras };
}

export function getCachedMeta(record: CardCacheRecord): CardCacheMeta {
  return {
    fetchedAt: record.fetchedAt,
    totalCount: record.totalCount,
    stale: isStale(record),
  };
}

export function isStale(record: CardCacheRecord, now: number = Date.now()): boolean {
  const fetched = Date.parse(record.fetchedAt);
  if (Number.isNaN(fetched)) return true;
  return now - fetched >= CARD_CACHE_TTL_MS;
}

export function indexCards(cards: Card[]): CardIndex {
  const byId = new Map<string, Card>();
  const byName = new Map<string, Card[]>();
  for (const card of cards) {
    byId.set(card.id, card);
    const key = normalizeCardName(card.name);
    const list = byName.get(key);
    if (list) list.push(card);
    else byName.set(key, [card]);
  }
  return { byId, byName };
}

export async function peekCardPool(): Promise<CardCacheRecord | null> {
  try {
    return asCacheRecord(await get(CARD_CACHE_KEY));
  } catch {
    return null;
  }
}

export async function clearCardCache(): Promise<void> {
  try {
    await del(CARD_CACHE_KEY);
  } catch {
    // private mode / missing IDB — still drop the in-memory pool
  }
  resetCardPoolState();
}

export async function countDrifted(cachedTotal: number): Promise<boolean> {
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    return false;
  }
  try {
    const { total } = await listCards({ limit: 1 });
    return total !== cachedTotal;
  } catch {
    return false;
  }
}

let inflightPool: Promise<Card[]> | null = null;
let sessionBooted = false;

export function isSessionBooted(): boolean {
  return sessionBooted;
}

export function markSessionBooted(): void {
  sessionBooted = true;
}

export function resetSessionBooted(): void {
  sessionBooted = false;
  inflightPool = null;
}

export async function loadCardPoolJoinable(opts?: {
  force?: boolean;
  allowBackground?: boolean;
  onProgress?: (n: number, total: number) => void;
  onFallback?: (err: unknown) => void;
}): Promise<Card[]> {
  if (inflightPool) return inflightPool;
  inflightPool = loadCardPool(opts).finally(() => {
    inflightPool = null;
  });
  return inflightPool;
}

export async function loadCardPool(opts?: {
  force?: boolean;
  allowBackground?: boolean;
  onProgress?: (n: number, total: number) => void;
  onFallback?: (err: unknown) => void;
}): Promise<Card[]> {
  const force = opts?.force === true;
  const allowBackground = opts?.allowBackground === true;

  if (!force && !allowBackground) {
    const cached = await peekCardPool();
    if (cached && cached.cards.length > 0) return cached.cards;
  }

  try {
    const { cards, total } = await fetchAllCards(opts?.onProgress);
    const stripped = cards.map(stripBlur);
    const record: CardCacheRecord = {
      version: 1,
      fetchedAt: new Date().toISOString(),
      totalCount: total,
      source: "proxy",
      cards: stripped,
    };
    try {
      await set(CARD_CACHE_KEY, record);
    } catch {
      // IDB write is best-effort; still return the crawled pool.
    }
    return stripped;
  } catch (err) {
    const cached = await peekCardPool();
    if (cached && cached.cards.length > 0) {
      opts?.onFallback?.(err);
      return cached.cards;
    }
    throw err;
  }
}
