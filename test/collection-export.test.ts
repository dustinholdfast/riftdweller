import { describe, expect, it } from "vitest";
import { indexCards } from "@/lib/cardPool";
import {
  collectionImportTemplate,
  collectionToText,
  parseCollectionJson,
  parseCollectionText,
} from "@/lib/collection";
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
  it("writes a 0-qty line per printing that import skips", () => {
    const file = collectionImportTemplate(
      [jinxDemoVen, jinxDemoOgn, recruitNx],
      "text",
    );
    expect(file.filename).toBe("riftdweller-collection-template.txt");
    expect(file.body).toContain("0 Jinx, Demolitionist (OGN #30)");
    expect(file.body).toContain("0 Recruit (NX) (OGN #272)");
    const parsed = parseCollectionText(file.body, pool);
    expect(parsed.owned).toEqual([]);
    expect(parsed.unknown).toBe(0);
    expect(parsed.ambiguous).toBe(0);
  });

  it("JSON template strips zeros on parse", () => {
    const file = collectionImportTemplate([jinxDemoOgn], "json");
    expect(file.filename).toBe("riftdweller-collection-template.json");
    const parsed = parseCollectionJson(file.body);
    expect(parsed.ok).toBe(true);
    if (parsed.ok) expect(parsed.value.owned).toEqual([]);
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
