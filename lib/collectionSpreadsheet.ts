import { normalizeCardName } from "@/lib/card";
import type { Card } from "@/types/card";
import { MAX_OWNED_QTY } from "@/types/collection";
import type { CardIndex } from "@/types/deck";
import * as XLSX from "xlsx";

export type CollectionSpreadsheetFormat = "csv" | "xls";

export interface CollectionImportFile {
  body: string | ArrayBuffer;
  filename: string;
  mime: string;
}

export interface CollectionSpreadsheetResult {
  owned: { cardId: string; quantity: number }[];
  merged: number;
  unknown: number;
  ambiguous: number;
}

const SPREADSHEET_HEADERS = [
  "Quantity",
  "Card Name",
  "Set",
  "Collector Number",
  "Variant",
  "Card ID",
] as const;

function sortPrintings(cards: Card[]): Card[] {
  return [...cards].sort((a, b) => {
    const set = a.set_id.localeCompare(b.set_id);
    if (set !== 0) return set;
    if (a.collector_number !== b.collector_number) {
      return a.collector_number - b.collector_number;
    }
    const variant = a.variant.localeCompare(b.variant);
    return variant !== 0 ? variant : a.name.localeCompare(b.name);
  });
}

function collectionCatalogRows(cards: Card[]): (string | number)[][] {
  return sortPrintings(cards.filter((card) => card.id && card.set_id)).map(
    (card) => [
      0,
      card.name,
      card.set_id,
      card.collector_number,
      card.variant,
      card.id,
    ],
  );
}

/** Spreadsheet catalog for bulk import. Quantity 0 is skipped; change it to 1–99. */
export function collectionImportTemplate(
  cards: Card[],
  format: CollectionSpreadsheetFormat,
): CollectionImportFile {
  const sheet = XLSX.utils.aoa_to_sheet([
    [...SPREADSHEET_HEADERS],
    ...collectionCatalogRows(cards),
  ]);
  sheet["!cols"] = [
    { wch: 10 },
    { wch: 36 },
    { wch: 10 },
    { wch: 18 },
    { wch: 12 },
    { wch: 24 },
  ];
  if (format === "csv") {
    return {
      body: `\uFEFF${XLSX.utils.sheet_to_csv(sheet)}`,
      filename: "riftdweller-collection-template.csv",
      mime: "text/csv;charset=utf-8",
    };
  }
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, sheet, "Collection");
  return {
    body: XLSX.write(workbook, { bookType: "biff8", type: "array" }),
    filename: "riftdweller-collection-template.xls",
    mime: "application/vnd.ms-excel",
  };
}

function normalizedColumn(value: unknown): string {
  return String(value ?? "")
    .replace(/^\uFEFF/, "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

function columnIndex(headers: unknown[], aliases: string[]): number {
  const normalized = headers.map(normalizedColumn);
  return normalized.findIndex((header) => aliases.includes(header));
}

/** Parse the first sheet of a CSV or legacy Excel (.xls) collection file. */
export function parseCollectionSpreadsheet(
  input: ArrayBuffer | string,
  cardIndex: CardIndex,
):
  | ({ ok: true } & CollectionSpreadsheetResult)
  | { ok: false; reason: "corrupt" } {
  try {
    const workbook = XLSX.read(input, {
      type: typeof input === "string" ? "string" : "array",
    });
    const firstName = workbook.SheetNames[0];
    if (!firstName) return { ok: false, reason: "corrupt" };
    const rows = XLSX.utils.sheet_to_json<unknown[]>(workbook.Sheets[firstName], {
      header: 1,
      defval: "",
      raw: false,
    });
    if (rows.length === 0) return { ok: false, reason: "corrupt" };

    const headers = rows[0];
    const qtyColumn = columnIndex(headers, ["quantity", "qty", "owned", "copies"]);
    const idColumn = columnIndex(headers, ["cardid", "id"]);
    const nameColumn = columnIndex(headers, ["cardname", "name", "card"]);
    const setColumn = columnIndex(headers, ["set", "setid"]);
    const collectorColumn = columnIndex(headers, [
      "collectornumber",
      "collector",
      "cardnumber",
      "number",
    ]);
    const variantColumn = columnIndex(headers, ["variant"]);
    const hasPrintingColumns =
      nameColumn >= 0 && setColumn >= 0 && collectorColumn >= 0;
    if (qtyColumn < 0 || (idColumn < 0 && !hasPrintingColumns)) {
      return { ok: false, reason: "corrupt" };
    }

    const byId = new Map<string, number>();
    let unknown = 0;
    let ambiguous = 0;
    for (const row of rows.slice(1)) {
      if (row.every((cell) => String(cell ?? "").trim() === "")) continue;
      const qtyText = String(row[qtyColumn] ?? "").trim();
      if (!/^(0|[1-9][0-9]*)$/.test(qtyText)) {
        unknown += 1;
        continue;
      }
      const qty = Number(qtyText);
      if (qty < 1) continue;

      const suppliedId = idColumn >= 0 ? String(row[idColumn] ?? "").trim() : "";
      let hits: Card[] = [];
      const direct = suppliedId ? cardIndex.byId.get(suppliedId) : undefined;
      if (direct) {
        hits = [direct];
      } else if (hasPrintingColumns) {
        const name = normalizeCardName(String(row[nameColumn] ?? ""));
        const setId = String(row[setColumn] ?? "").trim().toLowerCase();
        const collectorText = String(row[collectorColumn] ?? "").trim();
        const collector = Number(collectorText);
        const variant =
          variantColumn >= 0 ? String(row[variantColumn] ?? "").trim() : "";
        if (name && setId && /^\d+$/.test(collectorText)) {
          hits = [...cardIndex.byId.values()].filter(
            (card) =>
              normalizeCardName(card.name) === name &&
              card.set_id.toLowerCase() === setId &&
              card.collector_number === collector &&
              card.variant === variant,
          );
        }
      }

      if (hits.length === 1) {
        const id = hits[0].id;
        byId.set(id, Math.min(MAX_OWNED_QTY, (byId.get(id) ?? 0) + qty));
      } else if (hits.length > 1) {
        ambiguous += 1;
      } else {
        unknown += 1;
      }
    }
    const owned = [...byId.entries()].map(([cardId, quantity]) => ({
      cardId,
      quantity,
    }));
    return { ok: true, owned, merged: owned.length, unknown, ambiguous };
  } catch {
    return { ok: false, reason: "corrupt" };
  }
}
