import { beforeEach, describe, expect, it, vi } from "vitest";
import { del, get, set } from "idb-keyval";
import { fetchAllCards, listCards } from "@/lib/api";
import {
  CARD_CACHE_KEY,
  CARD_CACHE_TTL_MS,
  clearCardCache,
  countDrifted,
  getCardPoolState,
  isStale,
  loadCardPool,
  peekCardPool,
  setPool,
  setReady,
  type CardCacheRecord,
} from "@/lib/cardPool";
import { jinxDemoOgn, looseCannon } from "./fixtures/cards";

vi.mock("idb-keyval", () => ({
  get: vi.fn(),
  set: vi.fn(),
  del: vi.fn(),
}));

vi.mock("@/lib/api", () => ({
  fetchAllCards: vi.fn(),
  listCards: vi.fn(),
}));

const getMock = vi.mocked(get);
const setMock = vi.mocked(set);
const delMock = vi.mocked(del);
const fetchAllMock = vi.mocked(fetchAllCards);
const listCardsMock = vi.mocked(listCards);

function record(over: Partial<CardCacheRecord> = {}): CardCacheRecord {
  return {
    version: 1,
    fetchedAt: new Date().toISOString(),
    totalCount: 2,
    source: "proxy",
    cards: [looseCannon, jinxDemoOgn],
    ...over,
  };
}

beforeEach(() => {
  getMock.mockReset();
  setMock.mockReset();
  delMock.mockReset();
  fetchAllMock.mockReset();
  listCardsMock.mockReset();
  setMock.mockResolvedValue(undefined);
  delMock.mockResolvedValue(undefined);
});

describe("loadCardPool", () => {
  it("returns a non-empty cache without crawling on a plain read", async () => {
    const cached = record();
    getMock.mockResolvedValue(cached);

    const cards = await loadCardPool();

    expect(cards).toEqual(cached.cards);
    expect(fetchAllMock).not.toHaveBeenCalled();
    expect(setMock).not.toHaveBeenCalled();
  });

  it("crawls when allowBackground is true even if a cache exists", async () => {
    getMock.mockResolvedValue(record());
    fetchAllMock.mockResolvedValue({
      cards: [jinxDemoOgn],
      total: 1,
    });

    const cards = await loadCardPool({ allowBackground: true });

    expect(fetchAllMock).toHaveBeenCalledOnce();
    expect(cards).toEqual([jinxDemoOgn]);
    expect(setMock).toHaveBeenCalledWith(
      CARD_CACHE_KEY,
      expect.objectContaining({
        version: 1,
        source: "proxy",
        totalCount: 1,
        cards: [jinxDemoOgn],
      }),
    );
  });

  it("crawls when force is true even if a cache exists", async () => {
    getMock.mockResolvedValue(record());
    fetchAllMock.mockResolvedValue({
      cards: [looseCannon],
      total: 1,
    });

    const cards = await loadCardPool({ force: true });

    expect(fetchAllMock).toHaveBeenCalledOnce();
    expect(cards).toEqual([looseCannon]);
  });

  it("returns cache when the crawl fails", async () => {
    const cached = record();
    getMock.mockResolvedValue(cached);
    fetchAllMock.mockRejectedValue(new Error("offline"));
    const onFallback = vi.fn();

    const cards = await loadCardPool({ force: true, onFallback });

    expect(cards).toEqual(cached.cards);
    expect(onFallback).toHaveBeenCalledOnce();
  });

  it("clears the IDB pool and in-memory singleton", async () => {
    setPool([looseCannon]);
    setReady(true);
    await clearCardCache();
    expect(delMock).toHaveBeenCalledWith(CARD_CACHE_KEY);
    expect(getCardPoolState()).toEqual({
      cards: [],
      ready: false,
      refreshing: false,
      blocking: false,
    });
  });

  it("throws when the crawl fails and there is no cache", async () => {
    getMock.mockResolvedValue(undefined);
    fetchAllMock.mockRejectedValue(new Error("offline"));

    await expect(loadCardPool({ force: true })).rejects.toThrow("offline");
  });
});

describe("peekCardPool / isStale / countDrifted", () => {
  it("reads the single cache key", async () => {
    const cached = record();
    getMock.mockResolvedValue(cached);
    await expect(peekCardPool()).resolves.toEqual(cached);
    expect(getMock).toHaveBeenCalledWith(CARD_CACHE_KEY);
  });

  it("treats records at or past TTL as stale", () => {
    const fetchedAt = "2026-01-01T00:00:00.000Z";
    const rec = record({ fetchedAt });
    const t0 = Date.parse(fetchedAt);
    expect(isStale(rec, t0 + CARD_CACHE_TTL_MS - 1)).toBe(false);
    expect(isStale(rec, t0 + CARD_CACHE_TTL_MS)).toBe(true);
  });

  it("detects X-Total-Count drift and skips the check when offline", async () => {
    listCardsMock.mockResolvedValue({ cards: [looseCannon], total: 99 });
    await expect(countDrifted(2)).resolves.toBe(true);
    await expect(countDrifted(99)).resolves.toBe(false);

    vi.stubGlobal("navigator", { onLine: false });
    await expect(countDrifted(2)).resolves.toBe(false);
    vi.unstubAllGlobals();
  });
});
