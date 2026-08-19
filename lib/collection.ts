import { filterAndSortCards } from "@/components/builder/CardBrowser";
import { domainLabel, type DomainCount } from "@/components/builder/DomainPie";
import { isHydrationStub, normalizeCardName, stubCard } from "@/lib/card";
import { DOMAINS, primaryDomain } from "@/lib/domain";
import type { Card } from "@/types/card";
import type {
  CollectionEntry,
  CollectionIndex,
  StoredCollection,
} from "@/types/collection";
import {
  MAX_NAMED_OWNED_SHORT,
  MAX_OWNED_QTY,
} from "@/types/collection";
import type { CardIndex, Deck, ValidationIssue } from "@/types/deck";

export function emptyStoredCollection(
  now = new Date().toISOString(),
): StoredCollection {
  return { schemaVersion: 1, updatedAt: now, owned: [] };
}

export function emptyCollectionIndex(): CollectionIndex {
  return { byId: new Map(), byName: new Map() };
}

export function isTracking(owned: { quantity: number }[]): boolean {
  return owned.some((e) => e.quantity >= 1);
}

export function ownedByName(index: CollectionIndex, name: string): number {
  return index.byName.get(normalizeCardName(name)) ?? 0;
}

export function ownedById(index: CollectionIndex, cardId: string): number {
  return index.byId.get(cardId) ?? 0;
}

export function buildCollectionIndex(entries: CollectionEntry[]): CollectionIndex {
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

export function hydrateCollection(
  stored: StoredCollection,
  cardIndex: CardIndex,
): CollectionEntry[] {
  return stored.owned
    .filter((e) => Number.isFinite(e.quantity) && e.quantity >= 1)
    .map((e) => ({
      card: cardIndex.byId.get(e.cardId) ?? stubCard(e.cardId),
      quantity: e.quantity,
    }));
}

export function setOwnedQuantity(
  owned: { cardId: string; quantity: number }[],
  cardId: string,
  qty: number,
): { cardId: string; quantity: number }[] {
  const without = owned.filter((e) => e.cardId !== cardId);
  if (!Number.isFinite(qty)) return without;
  const next = Math.min(MAX_OWNED_QTY, Math.floor(qty));
  if (!Number.isInteger(next) || next < 1) return without;
  return [...without, { cardId, quantity: next }];
}

export function wasClamped(requested: number): boolean {
  return Number.isFinite(requested) && requested > MAX_OWNED_QTY;
}

export function deckNeedByName(deck: Deck): Map<string, number> {
  const m = new Map<string, number>();
  const add = (name: string, n: number) => {
    const k = normalizeCardName(name);
    m.set(k, (m.get(k) ?? 0) + n);
  };
  if (deck.legend) add(deck.legend.name, 1);
  if (deck.chosenChampion) add(deck.chosenChampion.name, 1);
  for (const e of deck.main) add(e.card.name, e.quantity);
  for (const e of deck.runes) add(e.card.name, e.quantity);
  for (const bf of deck.battlefields) add(bf.name, 1);
  return m;
}

export function deckDisplayNameByKey(deck: Deck): Map<string, string> {
  const m = new Map<string, string>();
  const add = (name: string) => {
    const k = normalizeCardName(name);
    if (!m.has(k)) m.set(k, name);
  };
  if (deck.legend) add(deck.legend.name);
  if (deck.chosenChampion) add(deck.chosenChampion.name);
  for (const e of deck.main) add(e.card.name);
  for (const e of deck.runes) add(e.card.name);
  for (const bf of deck.battlefields) add(bf.name);
  return m;
}

export function ownedShortIssues(
  deck: Deck,
  index: CollectionIndex,
  tracking: boolean,
): ValidationIssue[] {
  if (!tracking) return [];
  const display = deckDisplayNameByKey(deck);
  const named: ValidationIssue[] = [];
  let unownedNames = 0;
  for (const [key, need] of deckNeedByName(deck)) {
    const have = index.byName.get(key) ?? 0;
    const displayName = display.get(key) ?? key;
    if (have > 0 && need > have) {
      named.push({
        code: "owned-short",
        severity: "warning",
        message: `Own ${have} ${displayName}; deck uses ${need}.`,
        cardNames: [displayName],
      });
    } else if (have === 0 && need > 0) {
      unownedNames += 1;
    }
  }
  const issues: ValidationIssue[] = named.slice(0, MAX_NAMED_OWNED_SHORT);
  const overflow = named.length - issues.length;
  if (overflow > 0) {
    issues.push({
      code: "owned-short",
      severity: "warning",
      message: `${overflow} more names short of binder.`,
    });
  }
  if (unownedNames > 0) {
    issues.push({
      code: "owned-short",
      severity: "warning",
      message:
        unownedNames === 1
          ? "1 card not in binder."
          : `${unownedNames} cards not in binder.`,
    });
  }
  return issues;
}

export type OwnershipFacet = "all" | "owned" | "missing";

export function applyOwnershipFacet(
  cards: Card[],
  facet: OwnershipFacet,
  byId: Map<string, number>,
): Card[] {
  if (facet === "all") return cards;
  return cards.filter((c) => {
    const n = byId.get(c.id) ?? 0;
    return facet === "owned" ? n > 0 : n === 0;
  });
}

export type BinderFacet = "all" | "owned" | "short";

export function applyBinderFacet(
  cards: Card[],
  facet: BinderFacet,
  index: CollectionIndex,
  deck: Deck,
): Card[] {
  if (facet === "all") return cards;
  if (facet === "owned") {
    return cards.filter((c) => (index.byName.get(normalizeCardName(c.name)) ?? 0) > 0);
  }
  const need = deckNeedByName(deck);
  return cards.filter((c) => {
    const key = normalizeCardName(c.name);
    const want = need.get(key) ?? 0;
    if (want <= 0) return false;
    const have = index.byName.get(key) ?? 0;
    return want > have;
  });
}

export function visibilityCards(
  pool: Card[],
  opts: { showVariants: boolean; showTokens: boolean },
): Card[] {
  return filterAndSortCards(pool, "", {
    sets: [],
    factions: [],
    rarities: [],
    types: [],
    showVariants: opts.showVariants,
    showTokens: opts.showTokens,
    sort: "name",
  });
}

export interface SetCompletionRow {
  setId: string;
  owned: number;
  total: number;
}

export function setCompletion(
  entries: CollectionEntry[],
  visible: Card[],
): SetCompletionRow[] {
  const visibleBySet = new Map<string, Set<string>>();
  for (const card of visible) {
    if (!card.set_id) continue;
    const set = visibleBySet.get(card.set_id) ?? new Set();
    set.add(card.id);
    visibleBySet.set(card.set_id, set);
  }
  const ownedVisible = new Map<string, Set<string>>();
  const visibleIds = new Set(visible.map((c) => c.id));
  for (const entry of entries) {
    if (entry.quantity < 1) continue;
    if (isHydrationStub(entry.card) || !entry.card.set_id) continue;
    if (!visibleIds.has(entry.card.id)) continue;
    const set = ownedVisible.get(entry.card.set_id) ?? new Set();
    set.add(entry.card.id);
    ownedVisible.set(entry.card.set_id, set);
  }
  const setIds = [...visibleBySet.keys()].sort((a, b) => a.localeCompare(b));
  return setIds.map((setId) => ({
    setId,
    owned: ownedVisible.get(setId)?.size ?? 0,
    total: visibleBySet.get(setId)?.size ?? 0,
  }));
}

export function domainMix(entries: CollectionEntry[]): DomainCount[] {
  const map = new Map<string, number>();
  for (const entry of entries) {
    if (isHydrationStub(entry.card) || entry.quantity < 1) continue;
    const key = primaryDomain(entry.card).toLowerCase() || "colorless";
    map.set(key, (map.get(key) ?? 0) + entry.quantity);
  }
  const order = [...DOMAINS, "colorless"];
  const rows: DomainCount[] = [];
  for (const key of order) {
    const count = map.get(key) ?? 0;
    if (count > 0) rows.push({ key, label: domainLabel(key), count });
  }
  for (const [key, count] of map) {
    if (count > 0 && !order.includes(key)) {
      rows.push({ key, label: domainLabel(key), count });
    }
  }
  return rows;
}

const TAIL = /\s+\(([A-Za-z0-9]+)\s+#(\d+)(?:\s+(\S+))?\)$/;

export function collectionTextLine(qty: number, card: Card): string {
  const variant = card.variant ? ` ${card.variant}` : "";
  return `${qty} ${card.name} (${card.set_id} #${card.collector_number}${variant})`;
}

function sortPrintings(cards: Card[]): Card[] {
  return [...cards].sort((a, b) => {
    const set = a.set_id.localeCompare(b.set_id);
    if (set !== 0) return set;
    if (a.collector_number !== b.collector_number) {
      return a.collector_number - b.collector_number;
    }
    const v = a.variant.localeCompare(b.variant);
    if (v !== 0) return v;
    return a.name.localeCompare(b.name);
  });
}

export function collectionToJson(stored: StoredCollection): string {
  return `${JSON.stringify(stored, null, 2)}\n`;
}

export function collectionToText(entries: CollectionEntry[], updatedAt: string): string {
  const lines = [
    "# Riftdweller collection",
    `# Updated ${updatedAt}`,
    "",
  ];
  const sorted = [...entries].sort((a, b) => {
    const set = a.card.set_id.localeCompare(b.card.set_id);
    if (set !== 0) return set;
    if (a.card.collector_number !== b.card.collector_number) {
      return a.card.collector_number - b.card.collector_number;
    }
    const v = a.card.variant.localeCompare(b.card.variant);
    if (v !== 0) return v;
    return a.card.name.localeCompare(b.card.name);
  });
  for (const entry of sorted) {
    lines.push(collectionTextLine(entry.quantity, entry.card));
  }
  return `${lines.join("\n")}\n`;
}

/** Catalog file for bulk import. Qty 0 is skipped on import — change 0 to 1–99 for owned printings. */
export function collectionImportTemplate(
  cards: Card[],
  format: "text" | "json",
): { body: string; filename: string; mime: string } {
  const catalog = sortPrintings(cards.filter((c) => c.id && c.set_id));
  if (format === "json") {
    const stored: StoredCollection = {
      schemaVersion: 1,
      updatedAt: new Date().toISOString(),
      owned: catalog.map((card) => ({ cardId: card.id, quantity: 0 })),
    };
    return {
      body: collectionToJson(stored),
      filename: "riftdweller-collection-template.json",
      mime: "application/json;charset=utf-8",
    };
  }
  const lines = [
    "# Riftdweller collection template",
    "# Change 0 to how many copies you own (1–99). Leave 0 to skip.",
    "# Format: qty name (SET #collector [variant])",
    "# The set token is the rightmost (SET #…). Deck lists without (SET #) are skipped.",
    "",
  ];
  for (const card of catalog) {
    lines.push(collectionTextLine(0, card));
  }
  return {
    body: `${lines.join("\n")}\n`,
    filename: "riftdweller-collection-template.txt",
    mime: "text/plain;charset=utf-8",
  };
}

export function parseCollectionJson(
  raw: string,
):
  | { ok: true; value: StoredCollection }
  | { ok: false; reason: "unsupported" | "corrupt" } {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (
      typeof parsed === "object" &&
      parsed !== null &&
      !Array.isArray(parsed) &&
      (parsed as { schemaVersion?: unknown }).schemaVersion === 1 &&
      typeof (parsed as { updatedAt?: unknown }).updatedAt === "string" &&
      Array.isArray((parsed as { owned?: unknown }).owned)
    ) {
      const owned = (parsed as StoredCollection).owned;
      if (
        owned.every(
          (e) =>
            typeof e?.cardId === "string" &&
            typeof e.quantity === "number" &&
            Number.isFinite(e.quantity) &&
            Number.isInteger(e.quantity) &&
            e.quantity >= 0,
        )
      ) {
        return {
          ok: true,
          value: {
            ...(parsed as StoredCollection),
            owned: owned.filter((e) => e.quantity >= 1),
          },
        };
      }
    }
    if (
      typeof parsed === "object" &&
      parsed !== null &&
      !Array.isArray(parsed) &&
      typeof (parsed as { schemaVersion?: unknown }).schemaVersion === "number" &&
      (parsed as { schemaVersion: number }).schemaVersion !== 1
    ) {
      return { ok: false, reason: "unsupported" };
    }
    return { ok: false, reason: "corrupt" };
  } catch {
    return { ok: false, reason: "corrupt" };
  }
}

export function parseCollectionText(
  text: string,
  cardIndex: CardIndex,
): {
  owned: { cardId: string; quantity: number }[];
  merged: number;
  unknown: number;
  ambiguous: number;
} {
  const byId = new Map<string, number>();
  let unknown = 0;
  let ambiguous = 0;
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#") || line.startsWith("//")) continue;
    const m = line.match(/^(0|[1-9][0-9]*)\s+(.+)$/);
    if (!m) {
      unknown += 1;
      continue;
    }
    const qty = Number(m[1]);
    const rest = m[2];
    const tail = rest.match(TAIL);
    if (!tail) {
      unknown += 1;
      continue;
    }
    if (qty < 1) continue;
    const name = rest.slice(0, rest.length - tail[0].length).trim();
    const setId = tail[1];
    const collector = Number(tail[2]);
    const variant = tail[3] ?? "";
    const key = normalizeCardName(name);
    const hits = [...cardIndex.byId.values()].filter(
      (card) =>
        normalizeCardName(card.name) === key &&
        card.set_id.toLowerCase() === setId.toLowerCase() &&
        card.collector_number === collector &&
        card.variant === variant,
    );
    if (hits.length === 1) {
      const id = hits[0].id;
      byId.set(id, Math.min(MAX_OWNED_QTY, (byId.get(id) ?? 0) + qty));
    } else if (hits.length === 0) {
      unknown += 1;
    } else {
      ambiguous += 1;
    }
  }
  const owned = [...byId.entries()].map(([cardId, quantity]) => ({
    cardId,
    quantity,
  }));
  return { owned, merged: owned.length, unknown, ambiguous };
}
