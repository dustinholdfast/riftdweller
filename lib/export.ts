import type { Deck, DeckEntry } from "@/types/deck";

const MAIN_TYPE_ORDER: Record<string, number> = {
  Unit: 0,
  Spell: 1,
  Gear: 2,
};

function sortMain(entries: DeckEntry[]): DeckEntry[] {
  return [...entries].sort((a, b) => {
    const ta = MAIN_TYPE_ORDER[a.card.type ?? ""] ?? 9;
    const tb = MAIN_TYPE_ORDER[b.card.type ?? ""] ?? 9;
    if (ta !== tb) return ta - tb;
    return a.card.name.localeCompare(b.card.name);
  });
}

function qtyName(quantity: number, name: string): string {
  return `${quantity} ${name}`;
}

function sumQty(entries: DeckEntry[]): number {
  return entries.reduce((n, e) => n + e.quantity, 0);
}

/** Blur placeholders are cache-only and must not appear in exported JSON. */
function jsonReplacer(key: string, value: unknown): unknown {
  if (key === "image_blur_data_url") return undefined;
  return value;
}

/** Pretty-printed full hydrated Deck. */
export function toJson(deck: Deck): string {
  return `${JSON.stringify(deck, jsonReplacer, 2)}\n`;
}

/**
 * Player-pasteable list. Main/rune lines are `qty<space>name` (K21).
 * Legend, champion, and battlefields are names only.
 */
export function toText(deck: Deck): string {
  const lines: string[] = [];
  const name = deck.name.trim() || "Untitled Deck";
  lines.push(`# ${name}`);
  lines.push(`# Updated ${deck.updatedAt}`);
  lines.push("");

  lines.push("// Legend");
  if (deck.legend) lines.push(deck.legend.name);
  lines.push("");

  lines.push("// Chosen Champion");
  if (deck.chosenChampion) lines.push(deck.chosenChampion.name);
  lines.push("");

  lines.push(`// Main Deck (${sumQty(deck.main)})`);
  for (const entry of sortMain(deck.main)) {
    lines.push(qtyName(entry.quantity, entry.card.name));
  }
  lines.push("");

  lines.push(`// Rune Deck (${sumQty(deck.runes)})`);
  for (const entry of deck.runes) {
    lines.push(qtyName(entry.quantity, entry.card.name));
  }
  lines.push("");

  lines.push("// Battlefields");
  for (const card of deck.battlefields) {
    lines.push(card.name);
  }

  if (deck.notes && deck.notes.trim() !== "") {
    lines.push("");
    lines.push("// Notes");
    lines.push(deck.notes.trimEnd());
  }

  return `${lines.join("\n")}\n`;
}

export function exportFilename(name: string, ext: "json" | "txt"): string {
  const base =
    name
      .trim()
      .replace(/[<>:"/\\|?*\u0000-\u001f]+/g, "")
      .replace(/\s+/g, " ")
      .slice(0, 80)
      .trim() || "deck";
  return `${base}.${ext}`;
}
