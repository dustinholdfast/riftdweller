import {
  isHiddenVariant,
  isNonConstructed,
  normalizeCardName,
} from "@/lib/card";
import { newId } from "@/lib/id";
import { isStoredDeck } from "@/lib/storage";
import type { Card } from "@/types/card";
import type { CardIndex, StoredDeck } from "@/types/deck";

export type LeftoverReason = "unknown" | "ambiguous" | "bad-line" | "qty";
export type ImportSection =
  | "legend"
  | "champion"
  | "main"
  | "runes"
  | "battlefields";

export interface ImportLeftover {
  line: string;
  section: ImportSection;
  qty: number;
  name?: string;
  reason: LeftoverReason;
  candidates?: { id: string; set_id: string; variant: string }[];
}

export interface DeckTextParse {
  stored: StoredDeck;
  leftovers: ImportLeftover[];
  nameFromFile: string | null;
}

type ParseSection = ImportSection | "notes";

const QTY_LINE = /^(0|[1-9][0-9]*)\s+(.+)$/;
const LEADING_ONE = /^1\s+(.+)$/;
const MAX_IMPORT_QTY = 99;
/** Exact `toText` stamp (`# Updated ${updatedAt}`), not names like `# Updated Jinx`. */
const UPDATED_STAMP = /^# Updated \d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z$/;

const SECTION_HEADERS: { prefix: string; section: ParseSection }[] = [
  { prefix: "// Chosen Champion", section: "champion" },
  { prefix: "// Main Deck", section: "main" },
  { prefix: "// Rune Deck", section: "runes" },
  { prefix: "// Battlefields", section: "battlefields" },
  { prefix: "// Notes", section: "notes" },
  { prefix: "// Legend", section: "legend" },
];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function matchHeader(line: string): ParseSection | null {
  for (const { prefix, section } of SECTION_HEADERS) {
    if (line.startsWith(prefix)) return section;
  }
  return null;
}

function constructedPrintings(index: CardIndex, name: string): Card[] {
  const list = index.byName.get(normalizeCardName(name)) ?? [];
  return list.filter((c) => !isNonConstructed(c) && !isHiddenVariant(c, false));
}

function emptyStored(now: string, name: string): StoredDeck {
  return {
    schemaVersion: 1,
    id: newId(),
    name,
    createdAt: now,
    updatedAt: now,
    legendId: null,
    chosenChampionId: null,
    main: [],
    runes: [],
    battlefieldIds: [],
  };
}

function cloneStored(stored: StoredDeck): StoredDeck {
  const next: StoredDeck = {
    schemaVersion: 1,
    id: stored.id,
    name: stored.name,
    createdAt: stored.createdAt,
    updatedAt: stored.updatedAt,
    legendId: stored.legendId,
    chosenChampionId: stored.chosenChampionId,
    main: stored.main.map((e) => ({ cardId: e.cardId, quantity: e.quantity })),
    runes: stored.runes.map((e) => ({ cardId: e.cardId, quantity: e.quantity })),
    battlefieldIds: [...stored.battlefieldIds],
  };
  if (stored.notes !== undefined) next.notes = stored.notes;
  return next;
}

function addQtyRow(
  rows: { cardId: string; quantity: number }[],
  cardId: string,
  qty: number,
): void {
  const idx = rows.findIndex((e) => e.cardId === cardId);
  if (idx >= 0) {
    const current = rows[idx];
    if (current) current.quantity += qty;
    return;
  }
  rows.push({ cardId, quantity: qty });
}

function setBattlefieldId(ids: string[], cardId: string): void {
  const idx = ids.indexOf(cardId);
  if (idx >= 0) ids.splice(idx, 1);
  ids.push(cardId);
}

function applyResolved(
  stored: StoredDeck,
  section: ImportSection,
  cardId: string,
  qty: number,
  name: string,
  byName: Map<string, string>,
): void {
  const key = normalizeCardName(name);
  switch (section) {
    case "main":
      addQtyRow(stored.main, byName.get(key) ?? cardId, qty);
      if (!byName.has(key)) byName.set(key, cardId);
      break;
    case "runes":
      addQtyRow(stored.runes, byName.get(key) ?? cardId, qty);
      if (!byName.has(key)) byName.set(key, cardId);
      break;
    case "legend":
      stored.legendId = cardId;
      break;
    case "champion":
      stored.chosenChampionId = cardId;
      break;
    case "battlefields": {
      const existing = byName.get(key);
      if (existing) {
        const idx = stored.battlefieldIds.indexOf(existing);
        if (idx >= 0) stored.battlefieldIds[idx] = cardId;
      } else {
        stored.battlefieldIds.push(cardId);
      }
      byName.set(key, cardId);
      break;
    }
  }
}

function resolveLine(
  line: string,
  section: ImportSection,
  qty: number,
  name: string,
  index: CardIndex,
  stored: StoredDeck,
  leftovers: ImportLeftover[],
  byName: Map<string, string>,
): void {
  const hits = constructedPrintings(index, name);
  if (hits.length === 1) {
    const card = hits[0];
    if (card) applyResolved(stored, section, card.id, qty, name, byName);
    return;
  }
  const leftover: ImportLeftover = {
    line,
    section,
    qty,
    name,
    reason: "unknown",
  };
  if (hits.length >= 2) {
    leftover.reason = "ambiguous";
    leftover.candidates = hits.map((c) => ({
      id: c.id,
      set_id: c.set_id,
      variant: c.variant,
    }));
  }
  leftovers.push(leftover);
}

function parseNameOnly(
  line: string,
  section: ImportSection,
  index: CardIndex,
  stored: StoredDeck,
  leftovers: ImportLeftover[],
  byName: Map<string, string>,
): void {
  const stripped = line.match(LEADING_ONE)?.[1] ?? line;
  const name = stripped.trim();
  if (name === "") {
    leftovers.push({ line, section, qty: 1, reason: "bad-line" });
    return;
  }
  resolveLine(line, section, 1, name, index, stored, leftovers, byName);
}

function parseQtyLine(
  line: string,
  section: ImportSection,
  index: CardIndex,
  stored: StoredDeck,
  leftovers: ImportLeftover[],
  byName: Map<string, string>,
): void {
  const match = line.match(QTY_LINE);
  if (!match) {
    leftovers.push({ line, section, qty: 0, reason: "bad-line" });
    return;
  }
  const qty = Number(match[1]);
  const name = (match[2] ?? "").trim();
  if (name === "") {
    leftovers.push({ line, section, qty, reason: "bad-line" });
    return;
  }
  if (qty === 0) return;
  if (qty > MAX_IMPORT_QTY) {
    leftovers.push({ line, section, qty, name, reason: "qty" });
    return;
  }
  resolveLine(line, section, qty, name, index, stored, leftovers, byName);
}

function nameBySection(section: ImportSection): "main" | "runes" | "bf" | "slot" {
  if (section === "main") return "main";
  if (section === "runes") return "runes";
  if (section === "battlefields") return "bf";
  return "slot";
}

/** `name (SET #collector[ variant])` for the Import reprint picker. */
export function formatImportCandidateLabel(
  leftover: ImportLeftover,
  candidate: { id: string; set_id: string; variant: string },
  index: CardIndex,
): string {
  const card = index.byId.get(candidate.id);
  const name = leftover.name ?? card?.name ?? candidate.id;
  const collector = card?.collector_number ?? "";
  const variant = candidate.variant ? ` ${candidate.variant}` : "";
  return `${name} (${candidate.set_id} #${collector}${variant})`;
}

/** Apply a picker choice. Mutates a copy via the merge table; caller drops the leftover. */
export function applyLeftoverPick(
  stored: StoredDeck,
  leftover: ImportLeftover,
  cardId: string,
): StoredDeck {
  const next = cloneStored(stored);
  switch (leftover.section) {
    case "main":
      if (leftover.qty >= 1) addQtyRow(next.main, cardId, leftover.qty);
      break;
    case "runes":
      if (leftover.qty >= 1) addQtyRow(next.runes, cardId, leftover.qty);
      break;
    case "legend":
      next.legendId = cardId;
      break;
    case "champion":
      next.chosenChampionId = cardId;
      break;
    case "battlefields":
      setBattlefieldId(next.battlefieldIds, cardId);
      break;
  }
  return next;
}

export function parseDeckText(
  text: string,
  index: CardIndex,
  now: string = new Date().toISOString(),
): DeckTextParse {
  const leftovers: ImportLeftover[] = [];
  const noteLines: string[] = [];
  const mainByName = new Map<string, string>();
  const runeByName = new Map<string, string>();
  const bfByName = new Map<string, string>();
  const slotByName = new Map<string, string>();
  let nameFromFile: string | null = null;
  let section: ParseSection = "main";
  let started = false;
  const stored = emptyStored(now, "Untitled Deck");

  const maps = {
    main: mainByName,
    runes: runeByName,
    bf: bfByName,
    slot: slotByName,
  };

  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();

    if (!started) {
      if (line === "") continue;
      started = true;
      if (line.startsWith("# ") && !UPDATED_STAMP.test(line)) {
        const name = line.slice(2).trim();
        nameFromFile = name === "" ? null : name;
        if (nameFromFile) stored.name = nameFromFile;
        continue;
      }
    }

    if (section === "notes") {
      const header = matchHeader(line);
      if (header) {
        section = header;
        continue;
      }
      noteLines.push(raw);
      continue;
    }

    if (line === "") continue;

    if (line.startsWith("#") || line.startsWith("//")) {
      const header = matchHeader(line);
      if (header) section = header;
      continue;
    }

    const mapKey = nameBySection(section);
    if (section === "main" || section === "runes") {
      parseQtyLine(line, section, index, stored, leftovers, maps[mapKey]);
    } else {
      parseNameOnly(line, section, index, stored, leftovers, maps[mapKey]);
    }
  }

  const notes = noteLines.join("\n").trim();
  if (notes !== "") stored.notes = notes;

  return { stored, leftovers, nameFromFile };
}

function isHydratedQtyRow(value: unknown): boolean {
  if (!isRecord(value)) return false;
  if (!isRecord(value.card) || typeof value.card.id !== "string") return false;
  return typeof value.quantity === "number" && Number.isFinite(value.quantity);
}

function isHydratedBattlefield(value: unknown): boolean {
  return isRecord(value) && typeof value.id === "string";
}

/** Hydrated `toJson` Deck (no schemaVersion). Ids only — ignore embedded Card fields. */
export function isHydratedDeckExport(value: unknown): boolean {
  if (!isRecord(value)) return false;
  if (value.schemaVersion === 1) return false;
  if (typeof value.id !== "string" || typeof value.name !== "string") {
    return false;
  }
  if (!Array.isArray(value.main) || !value.main.every(isHydratedQtyRow)) {
    return false;
  }
  if (!Array.isArray(value.runes) || !value.runes.every(isHydratedQtyRow)) {
    return false;
  }
  if (
    !Array.isArray(value.battlefields) ||
    !value.battlefields.every(isHydratedBattlefield)
  ) {
    return false;
  }
  return true;
}

function cardIdOf(value: unknown): string | null {
  if (!isRecord(value) || typeof value.id !== "string") return null;
  return value.id;
}

function projectHydrated(value: Record<string, unknown>): StoredDeck {
  const now = new Date().toISOString();
  const stored: StoredDeck = {
    schemaVersion: 1,
    id: typeof value.id === "string" ? value.id : newId(),
    name: typeof value.name === "string" ? value.name : "Untitled Deck",
    createdAt: typeof value.createdAt === "string" ? value.createdAt : now,
    updatedAt: typeof value.updatedAt === "string" ? value.updatedAt : now,
    legendId: cardIdOf(value.legend),
    chosenChampionId: cardIdOf(value.chosenChampion),
    main: (value.main as { card: { id: string }; quantity: number }[]).map(
      (e) => ({ cardId: e.card.id, quantity: e.quantity }),
    ),
    runes: (value.runes as { card: { id: string }; quantity: number }[]).map(
      (e) => ({ cardId: e.card.id, quantity: e.quantity }),
    ),
    battlefieldIds: (value.battlefields as { id: string }[]).map((c) => c.id),
  };
  if (typeof value.notes === "string") stored.notes = value.notes;
  return stored;
}

export function parseDeckJson(
  raw: string,
): { ok: true; stored: StoredDeck } | { ok: false; reason: "corrupt" } {
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return { ok: false, reason: "corrupt" };
  }
  if (isRecord(value) && Array.isArray(value.owned) && "schemaVersion" in value) {
    return { ok: false, reason: "corrupt" };
  }
  if (isStoredDeck(value)) return { ok: true, stored: value };
  if (isHydratedDeckExport(value) && isRecord(value)) {
    return { ok: true, stored: projectHydrated(value) };
  }
  return { ok: false, reason: "corrupt" };
}
