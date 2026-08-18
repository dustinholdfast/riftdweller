import {
  BACKOFF_ATTEMPTS,
  BACKOFF_BASE_MS,
  BACKOFF_JITTER_MS,
  DEFAULT_API_PREFIX,
  PAGE_LIMIT,
  PAGE_LIMIT_MAX,
  PAGE_LIMIT_MIN,
} from "@/lib/constants";
import { mapApiCard } from "@/lib/card";
import type { ListCardsQuery } from "@/types/api";
import type { Card, CardFilters } from "@/types/card";

export type { ListCardsQuery } from "@/types/api";

const FETCH_INIT: RequestInit = {
  cache: "no-store",
  credentials: "omit",
};

function apiPrefix(): string {
  return (process.env.NEXT_PUBLIC_API_PREFIX ?? DEFAULT_API_PREFIX).replace(
    /\/$/,
    "",
  );
}

function clampLimit(limit: number): number {
  return Math.min(PAGE_LIMIT_MAX, Math.max(PAGE_LIMIT_MIN, Math.floor(limit)));
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function parseRetryAfterMs(header: string | null): number | null {
  if (!header) return null;
  const trimmed = header.trim();
  if (/^\d+(\.\d+)?$/.test(trimmed)) {
    return Math.max(0, Number(trimmed) * 1000);
  }
  const when = Date.parse(trimmed);
  if (Number.isNaN(when)) return null;
  return Math.max(0, when - Date.now());
}

function backoffDelayMs(attempt: number, retryAfter: string | null): number {
  const honored = parseRetryAfterMs(retryAfter);
  if (honored != null) return honored;
  const jitter = Math.floor(Math.random() * (BACKOFF_JITTER_MS + 1));
  return BACKOFF_BASE_MS * 2 ** attempt + jitter;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function asStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === "string");
}

function parseTotalCount(header: string | null): number | null {
  if (header == null || header === "") return null;
  const n = Number(header);
  return Number.isFinite(n) ? n : null;
}

async function apiFetch(
  path: string,
  search?: URLSearchParams,
): Promise<{ json: unknown; total: number | null }> {
  const qs = search && search.size > 0 ? `?${search}` : "";
  const url = `${apiPrefix()}${path}${qs}`;

  for (let attempt = 0; attempt < BACKOFF_ATTEMPTS; attempt++) {
    let res: Response;
    try {
      res = await fetch(url, {
        ...FETCH_INIT,
        headers: { Accept: "application/json" },
      });
    } catch (err) {
      if (attempt === BACKOFF_ATTEMPTS - 1) throw err;
      await sleep(backoffDelayMs(attempt, null));
      continue;
    }

    if (res.ok) {
      return {
        json: await res.json(),
        total: parseTotalCount(res.headers.get("x-total-count")),
      };
    }

    const retryable = res.status === 429 || res.status >= 500;
    if (!retryable || attempt === BACKOFF_ATTEMPTS - 1) {
      throw new Error(`Request failed: ${res.status} ${res.statusText}`);
    }
    await sleep(backoffDelayMs(attempt, res.headers.get("retry-after")));
  }

  throw new Error("Request failed after retries");
}

function listQueryParams(query: ListCardsQuery): URLSearchParams {
  const params = new URLSearchParams();
  if (query.q) params.set("q", query.q);
  if (query.set_id) params.set("set_id", query.set_id);
  if (query.faction) params.set("faction", query.faction);
  if (query.rarity) params.set("rarity", query.rarity);
  if (query.type) params.set("type", query.type);
  if (query.is_banned != null) params.set("is_banned", String(query.is_banned));
  if (query.sort) params.set("sort", query.sort);
  if (query.limit != null) params.set("limit", String(clampLimit(query.limit)));
  if (query.offset != null) {
    params.set("offset", String(Math.max(0, Math.floor(query.offset))));
  }
  return params;
}

export async function listCards(
  query: ListCardsQuery = {},
): Promise<{ cards: Card[]; total: number }> {
  const { json, total } = await apiFetch("/cards", listQueryParams(query));
  const rows = Array.isArray(json) ? json : [];
  const cards = rows.map(mapApiCard);
  return { cards, total: total ?? cards.length };
}

export async function getCard(id: string): Promise<Card> {
  // encodeURIComponent so ids like ogn-301-star-298 and OGN-301* survive the path.
  const { json } = await apiFetch(`/cards/${encodeURIComponent(id)}`);
  return mapApiCard(json);
}

export async function getFilters(): Promise<CardFilters> {
  const { json } = await apiFetch("/cards/filters");
  const rec = isRecord(json) ? json : {};
  return {
    sets: asStringArray(rec.sets),
    factions: asStringArray(rec.factions),
    rarities: asStringArray(rec.rarities),
    types: asStringArray(rec.types),
  };
}

export async function fetchAllCards(
  onProgress?: (n: number, total: number) => void,
): Promise<{ cards: Card[]; total: number }> {
  const cards: Card[] = [];
  let offset = 0;
  let reportedTotal: number | null = null;

  while (true) {
    if (reportedTotal != null && offset >= reportedTotal) break;

    const params = new URLSearchParams();
    params.set("limit", String(PAGE_LIMIT));
    params.set("offset", String(offset));
    const { json, total } = await apiFetch("/cards", params);
    if (total != null) reportedTotal = total;

    const rows = Array.isArray(json) ? json : [];
    if (rows.length === 0) break;

    for (const row of rows) {
      cards.push(mapApiCard(row));
    }
    onProgress?.(cards.length, reportedTotal ?? cards.length);

    if (rows.length < PAGE_LIMIT) break;
    offset += PAGE_LIMIT;
  }

  return { cards, total: reportedTotal ?? cards.length };
}
