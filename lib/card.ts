import { CARD_TYPES, type Card, type CardType } from "@/types/card";
import type { Deck } from "@/types/deck";

const CARD_TYPE_SET = new Set<string>(CARD_TYPES);

const KNOWN_CARD_KEYS = new Set([
  "id",
  "name",
  "set_id",
  "collector_number",
  "variant",
  "rarity",
  "faction",
  "domains",
  "type",
  "orientation",
  "stats",
  "image",
  "image_thumb",
  "is_banned",
  "description",
  "flavor_text",
  "keywords",
  "tags",
  "image_blur_data_url",
]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function asString(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

function asNullableString(value: unknown): string | null {
  if (value == null) return null;
  return typeof value === "string" ? value : String(value);
}

function asFiniteNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() !== "") {
    const n = Number(value);
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

function asStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === "string");
}

function mapStats(raw: unknown): Card["stats"] {
  if (!isRecord(raw)) return null;
  return {
    energy: asFiniteNumber(raw.energy),
    might: asFiniteNumber(raw.might),
    power: asFiniteNumber(raw.power),
  };
}

function mapThumb(raw: unknown): Card["image_thumb"] {
  if (!isRecord(raw)) return null;
  return {
    small: asNullableString(raw.small),
    medium: asNullableString(raw.medium),
    large: asNullableString(raw.large),
  };
}

export function mapApiCard(raw: unknown): Card {
  const rec = isRecord(raw) ? raw : {};
  const extras: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(rec)) {
    if (!KNOWN_CARD_KEYS.has(key)) extras[key] = value;
  }

  let type: CardType | null = null;
  if (typeof rec.type === "string") {
    if (CARD_TYPE_SET.has(rec.type)) {
      type = rec.type as CardType;
    } else {
      extras.rawType = rec.type;
    }
  }

  const card: Card = {
    id: asString(rec.id),
    name: asString(rec.name, asString(rec.id)),
    set_id: asString(rec.set_id),
    collector_number: asFiniteNumber(rec.collector_number) ?? 0,
    variant: asString(rec.variant),
    rarity: rec.rarity == null ? null : asString(rec.rarity),
    faction: rec.faction == null ? null : asString(rec.faction),
    domains: asStringArray(rec.domains),
    type,
    orientation: rec.orientation == null ? null : asString(rec.orientation),
    stats: rec.stats === undefined ? null : mapStats(rec.stats),
    image: rec.image == null ? null : asString(rec.image),
    image_thumb: rec.image_thumb === undefined ? null : mapThumb(rec.image_thumb),
    is_banned: rec.is_banned === true,
  };

  if ("description" in rec) {
    card.description = rec.description == null ? null : asString(rec.description);
  }
  if ("flavor_text" in rec) {
    card.flavor_text = rec.flavor_text == null ? null : asString(rec.flavor_text);
  }
  if ("keywords" in rec) {
    card.keywords = asStringArray(rec.keywords);
  }
  if ("tags" in rec) {
    card.tags = asStringArray(rec.tags);
  }
  if (Object.keys(extras).length > 0) {
    card.extras = extras;
  }
  return card;
}

export function stubCard(id: string): Card {
  return {
    id,
    name: id,
    set_id: "",
    collector_number: 0,
    variant: "",
    rarity: null,
    faction: null,
    domains: [],
    type: null,
    orientation: null,
    stats: null,
    image: null,
    image_thumb: null,
    is_banned: false,
    extras: { missing: true },
  };
}

export function isHydrationStub(card: Card): boolean {
  return card.extras?.missing === true;
}

export function isToken(card: Card): boolean {
  if (isHydrationStub(card)) return false;
  if (card.type == null) return true;
  return /^t\d+/i.test(card.variant);
}

/** Constructed-illegal reference cards, including unmarked OGN tokens. */
export function isNonConstructed(card: Card): boolean {
  if (isHydrationStub(card)) return false;
  if (isToken(card)) return true;
  const n = normalizeCardName(card.name);
  if (/^recruit\s*\(/.test(n)) return true;
  if (n === "sprite" && card.set_id.toUpperCase() === "OGN") return true;
  return false;
}

export function isHiddenVariant(card: Card, showVariants: boolean): boolean {
  if (showVariants) return false;
  if (card.variant === "") return false;
  if (/^r\d+/i.test(card.variant) && card.type === "Rune") return false;
  return true;
}

export function normalizeCardName(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, " ");
}

export function mainNameCounts(deck: Deck): Map<string, number> {
  const m = new Map<string, number>();
  const add = (name: string, n: number) => {
    const k = normalizeCardName(name);
    m.set(k, (m.get(k) ?? 0) + n);
  };
  for (const e of deck.main) add(e.card.name, e.quantity);
  if (deck.chosenChampion) add(deck.chosenChampion.name, 1);
  return m;
}

export type ChampionMatch = "match" | "mismatch" | "unknown";

export function championTag(card: Card): string | null {
  const tagged = (card.tags ?? [])
    .map((t) => t.trim())
    .find((t) => t.length > 0);
  if (tagged) return normalizeCardName(tagged);
  const m = card.name.match(/^(.+?),\s+\S/);
  return m ? normalizeCardName(m[1]) : null;
}

export function matchChosenChampion(
  legend: Card | null,
  champ: Card | null,
): ChampionMatch {
  if (!legend || !champ) return "unknown";
  const a = championTag(legend);
  const b = championTag(champ);
  if (!a || !b) return "unknown";
  return a === b ? "match" : "mismatch";
}
