import { describe, expect, it } from "vitest";
import { indexCards } from "@/lib/cardPool";
import {
  collectionToText,
  parseCollectionJson,
  parseCollectionText,
} from "@/lib/collection";
import {
  collectionImportTemplate,
  parseCollectionSpreadsheet,
} from "@/lib/collectionSpreadsheet";
import {
  jinxDemoOgn,
  jinxDemoVen,
  recruitNx,
  makeCard,
} from "./fixtures/cards";

const jinxAlt = makeCard({
  ...jinxDemoOgn,
  id: "ogn-030-a",
  variant: "a",
});

const pool = indexCards([jinxDemoOgn, jinxDemoVen, jinxAlt, recruitNx]);

describe("collection text export/import", () => {
  it("round-trips OGN and VEN Jinx printings", () => {
    const text = collectionToText(
      [
        { card: jinxDemoOgn, quantity: 2 },
        { card: jinxDemoVen, quantity: 1 },
      ],
      "2026-08-18T00:00:00.000Z",
    );
    const parsed = parseCollectionText(text, pool);
    expect(parsed.unknown).toBe(0);
    expect(parsed.ambiguous).toBe(0);
    expect(parsed.owned).toEqual(
      expect.arrayContaining([
        { cardId: jinxDemoOgn.id, quantity: 2 },
        { cardId: jinxDemoVen.id, quantity: 1 },
      ]),
    );
  });

  it("parses alt-art variant and Recruit (NX) with a rightmost set token", () => {
    const parsed = parseCollectionText(
      "1 Jinx, Demolitionist (OGN #30 a)\n1 Recruit (NX) (OGN #272)\n",
      pool,
    );
    expect(parsed.owned).toEqual(
      expect.arrayContaining([
        { cardId: jinxAlt.id, quantity: 1 },
        { cardId: recruitNx.id, quantity: 1 },
      ]),
    );
  });

  it("skips deck text without a set token", () => {
    const parsed = parseCollectionText("3 Jinx, Demolitionist\n", pool);
    expect(parsed.owned).toEqual([]);
    expect(parsed.unknown).toBe(1);
  });

  it("skips ambiguous printings", () => {
    const twin = makeCard({
      ...jinxDemoOgn,
      id: "ogn-030-dup",
    });
    const parsed = parseCollectionText(
      "1 Jinx, Demolitionist (OGN #30)\n",
      indexCards([jinxDemoOgn, twin]),
    );
    expect(parsed.owned).toEqual([]);
    expect(parsed.ambiguous).toBe(1);
  });
});

describe("collectionImportTemplate", () => {
  it("writes a CSV row per printing that import skips at quantity 0", () => {
    const file = collectionImportTemplate(
      [jinxDemoVen, jinxDemoOgn, recruitNx],
      "csv",
    );
    expect(file.filename).toBe("riftdweller-collection-template.csv");
    expect(file.body).toEqual(expect.any(String));
    const parsed = parseCollectionSpreadsheet(file.body as string, pool);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.owned).toEqual([]);
    expect(parsed.unknown).toBe(0);
    expect(parsed.ambiguous).toBe(0);
  });

  it("writes and reads a legacy XLS workbook", () => {
    const file = collectionImportTemplate([jinxDemoOgn], "xls");
    expect(file.filename).toBe("riftdweller-collection-template.xls");
    expect(file.body).toBeInstanceOf(ArrayBuffer);
    const parsed = parseCollectionSpreadsheet(file.body, pool);
    expect(parsed.ok).toBe(true);
    if (parsed.ok) expect(parsed.owned).toEqual([]);
  });
});

describe("parseCollectionSpreadsheet", () => {
  it("imports CSV rows by card id or printing columns and reports bad rows", () => {
    const parsed = parseCollectionSpreadsheet(
      [
        "Quantity,Card Name,Set,Collector Number,Variant,Card ID",
        `2,Wrong Name,XXX,999,,${jinxDemoOgn.id}`,
        "1,Recruit (NX),OGN,272,,",
        "1,Missing Card,OGN,999,,",
        "0,Ignored,OGN,999,,",
      ].join("\n"),
      pool,
    );
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.owned).toEqual(
      expect.arrayContaining([
        { cardId: jinxDemoOgn.id, quantity: 2 },
        { cardId: recruitNx.id, quantity: 1 },
      ]),
    );
    expect(parsed.unknown).toBe(1);
    expect(parsed.ambiguous).toBe(0);
  });

  it("rejects spreadsheets without quantity and printing identifiers", () => {
    expect(parseCollectionSpreadsheet("Name,Count\nJinx,2", pool)).toEqual({
      ok: false,
      reason: "corrupt",
    });
  });
});

describe("parseCollectionJson", () => {
  it("accepts v1 and refuses unknown schema", () => {
    const ok = parseCollectionJson(
      JSON.stringify({
        schemaVersion: 1,
        updatedAt: "2026-01-01T00:00:00.000Z",
        owned: [{ cardId: jinxDemoOgn.id, quantity: 2 }],
      }),
    );
    expect(ok.ok).toBe(true);
    const bad = parseCollectionJson(
      JSON.stringify({ schemaVersion: 3, updatedAt: "x", owned: [] }),
    );
    expect(bad).toEqual({ ok: false, reason: "unsupported" });
  });
});
