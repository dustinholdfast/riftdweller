import type { Deck, StoredDeck } from "@/types/deck";

export const SHARE_VERSION = 1 as const;
export const SHARE_SOFT_MAX = 2000;
export const SHARE_HARD_MAX = 8000;

export interface SharePayloadV1 {
  v: 1;
  n?: string;
  l?: string | null;
  c?: string | null;
  m: [string, number][];
  r: [string, number][];
  b: string[];
  o?: string;
}

export type EncodeShareResult =
  | { ok: true; encoded: string; omittedNotes: boolean }
  | { ok: false; reason: "too-large" };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isQtyTuple(value: unknown): value is [string, number] {
  return (
    Array.isArray(value) &&
    value.length === 2 &&
    typeof value[0] === "string" &&
    typeof value[1] === "number" &&
    Number.isFinite(value[1])
  );
}

function isSharePayloadV1(value: unknown): value is SharePayloadV1 {
  if (!isRecord(value)) return false;
  if (value.v !== SHARE_VERSION) return false;
  if (!Array.isArray(value.m) || !value.m.every(isQtyTuple)) return false;
  if (!Array.isArray(value.r) || !value.r.every(isQtyTuple)) return false;
  if (!Array.isArray(value.b) || !value.b.every((id) => typeof id === "string")) {
    return false;
  }
  if (value.n !== undefined && typeof value.n !== "string") return false;
  if (value.l !== undefined && value.l !== null && typeof value.l !== "string") {
    return false;
  }
  if (value.c !== undefined && value.c !== null && typeof value.c !== "string") {
    return false;
  }
  if (value.o !== undefined && typeof value.o !== "string") return false;
  return true;
}

/** btoa is latin-1; encode UTF-8 bytes so notes stay lossless. */
function toBase64Url(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function fromBase64Url(encoded: string): string {
  const padded = encoded.replace(/-/g, "+").replace(/_/g, "/");
  const pad = padded.length % 4 === 0 ? "" : "=".repeat(4 - (padded.length % 4));
  const binary = atob(padded + pad);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}

function withoutNotes(payload: SharePayloadV1): SharePayloadV1 {
  const next: SharePayloadV1 = {
    v: payload.v,
    m: payload.m,
    r: payload.r,
    b: payload.b,
  };
  if (payload.n !== undefined) next.n = payload.n;
  if (payload.l !== undefined) next.l = payload.l;
  if (payload.c !== undefined) next.c = payload.c;
  return next;
}

export function deckToSharePayload(deck: Deck): SharePayloadV1 {
  const payload: SharePayloadV1 = {
    v: SHARE_VERSION,
    m: deck.main.map((entry) => [entry.card.id, entry.quantity]),
    r: deck.runes.map((entry) => [entry.card.id, entry.quantity]),
    b: deck.battlefields.map((card) => card.id),
  };
  if (deck.name) payload.n = deck.name;
  if (deck.legend) payload.l = deck.legend.id;
  if (deck.chosenChampion) payload.c = deck.chosenChampion.id;
  if (deck.notes) payload.o = deck.notes;
  return payload;
}

export function encodeShare(payload: SharePayloadV1): string {
  return `v${SHARE_VERSION}.${toBase64Url(JSON.stringify(payload))}`;
}

export function decodeShare(raw: string): SharePayloadV1 {
  const dot = raw.indexOf(".");
  if (dot < 1) throw new Error("Unsupported share version");
  const version = raw.slice(0, dot);
  const body = raw.slice(dot + 1);
  if (version !== `v${SHARE_VERSION}`) {
    throw new Error("Unsupported share version");
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(fromBase64Url(body));
  } catch {
    throw new Error("Invalid share payload");
  }
  if (!isSharePayloadV1(parsed)) {
    throw new Error("Invalid share payload");
  }
  return parsed;
}

export function encodeShareChecked(payload: SharePayloadV1): EncodeShareResult {
  const encoded = encodeShare(payload);
  if (encoded.length <= SHARE_SOFT_MAX) {
    return { ok: true, encoded, omittedNotes: false };
  }

  const hasNotes = payload.o !== undefined && payload.o !== "";
  if (hasNotes) {
    const stripped = encodeShare(withoutNotes(payload));
    if (stripped.length > SHARE_HARD_MAX) {
      return { ok: false, reason: "too-large" };
    }
    return { ok: true, encoded: stripped, omittedNotes: true };
  }

  if (encoded.length > SHARE_HARD_MAX) {
    return { ok: false, reason: "too-large" };
  }
  return { ok: true, encoded, omittedNotes: false };
}

export function payloadToStoredDeck(
  p: SharePayloadV1,
  id: string,
  now: string,
): StoredDeck {
  const stored: StoredDeck = {
    schemaVersion: 1,
    id,
    name: p.n?.trim() || "Shared deck",
    createdAt: now,
    updatedAt: now,
    legendId: p.l ?? null,
    chosenChampionId: p.c ?? null,
    main: p.m.map(([cardId, quantity]) => ({ cardId, quantity })),
    runes: p.r.map(([cardId, quantity]) => ({ cardId, quantity })),
    battlefieldIds: [...p.b],
  };
  if (p.o !== undefined) stored.notes = p.o;
  return stored;
}

/** Always `/#d=` — never `/collection`. Hash stays off the server. */
export function shareHref(encoded: string): string {
  const origin = typeof window !== "undefined" ? window.location.origin : "";
  return `${origin}/#d=${encoded}`;
}

export function encodedFromShareHash(hash: string): string | null {
  if (!hash.startsWith("#d=")) return null;
  const encoded = hash.slice(3);
  return encoded === "" ? null : encoded;
}

/** Only `/#d=` is valid. `/collection#d=` and other hashes are ignored. */
export function shouldConsumeShareHash(pathname: string, hash: string): boolean {
  return pathname === "/" && hash.startsWith("#d=");
}

export function hrefWithoutShareHash(
  pathname: string,
  search: string,
  hash: string,
): string {
  if (!hash.startsWith("#d=")) return `${pathname}${search}${hash}`;
  return `${pathname}${search}` || "/";
}
