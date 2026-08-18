import { describe, expect, it } from "vitest";
import { stubCard } from "@/lib/card";
import { emptyDeck } from "@/lib/deck";
import {
  SHARE_HARD_MAX,
  SHARE_SOFT_MAX,
  decodeShare,
  deckToSharePayload,
  encodeShare,
  encodeShareChecked,
  payloadToStoredDeck,
  shareHref,
  type SharePayloadV1,
} from "@/lib/share";
import {
  altarToUnity,
  calmRune,
  furyRune,
  jinxRebel,
  looseCannon,
  siphonPower,
} from "./fixtures/cards";

function smallDeck() {
  return {
    ...emptyDeck("Legal Jinx"),
    legend: looseCannon,
    chosenChampion: jinxRebel,
    main: [{ card: siphonPower, quantity: 2 }],
    runes: [
      { card: furyRune, quantity: 6 },
      { card: calmRune, quantity: 6 },
    ],
    battlefields: [altarToUnity],
    notes: "Aggro plan",
  };
}

describe("deckToSharePayload / encodeShare / decodeShare", () => {
  it("round-trips a small deck", () => {
    const deck = smallDeck();
    const payload = deckToSharePayload(deck);
    const encoded = encodeShare(payload);
    const decoded = decodeShare(encoded);

    expect(encoded.startsWith("v1.")).toBe(true);
    expect(encoded).not.toMatch(/[+/=]/);
    expect(decoded).toEqual(payload);
    expect(decoded).toMatchObject({
      v: 1,
      n: "Legal Jinx",
      l: looseCannon.id,
      c: jinxRebel.id,
      m: [[siphonPower.id, 2]],
      r: [
        [furyRune.id, 6],
        [calmRune.id, 6],
      ],
      b: [altarToUnity.id],
      o: "Aggro plan",
    });

    const now = "2026-08-18T00:00:00.000Z";
    const stored = payloadToStoredDeck(decoded, "shared-1", now);
    expect(stored).toEqual({
      schemaVersion: 1,
      id: "shared-1",
      name: "Legal Jinx",
      notes: "Aggro plan",
      createdAt: now,
      updatedAt: now,
      legendId: looseCannon.id,
      chosenChampionId: jinxRebel.id,
      main: [{ cardId: siphonPower.id, quantity: 2 }],
      runes: [
        { cardId: furyRune.id, quantity: 6 },
        { cardId: calmRune.id, quantity: 6 },
      ],
      battlefieldIds: [altarToUnity.id],
    });
  });

  it("throws on a bad version", () => {
    const encoded = encodeShare(deckToSharePayload(smallDeck()));
    const body = encoded.slice(encoded.indexOf(".") + 1);
    expect(() => decodeShare(`v2.${body}`)).toThrow("Unsupported share version");
    expect(() => decodeShare("v0.abc")).toThrow("Unsupported share version");
    expect(() => decodeShare("not-a-share")).toThrow("Unsupported share version");
  });

  it("throws on bad JSON", () => {
    expect(() => decodeShare("v1.!!!")).toThrow("Invalid share payload");
    expect(() => decodeShare(`v1.${btoa("not-json").replace(/=+$/g, "")}`)).toThrow(
      "Invalid share payload",
    );
  });

  it("keeps a missing id through encode/decode", () => {
    const missing = stubCard("missing-ogn-999");
    const deck = {
      ...smallDeck(),
      main: [
        { card: siphonPower, quantity: 1 },
        { card: missing, quantity: 2 },
      ],
    };
    const decoded = decodeShare(encodeShare(deckToSharePayload(deck)));
    expect(decoded.m).toContainEqual(["missing-ogn-999", 2]);

    const stored = payloadToStoredDeck(decoded, "id", "2026-08-18T00:00:00.000Z");
    expect(stored.main).toContainEqual({ cardId: "missing-ogn-999", quantity: 2 });
  });
});

describe("shareHref", () => {
  it("uses path / and a #d= hash", () => {
    const href = shareHref("v1.abc");
    const url = new URL(href);
    expect(url.pathname).toBe("/");
    expect(url.hash.startsWith("#d=")).toBe(true);
    expect(url.hash).toBe("#d=v1.abc");
    expect(href).toBe(`${window.location.origin}/#d=v1.abc`);
    expect(url.pathname).not.toBe("/collection");
    expect(href).not.toContain("/collection");
  });
});

describe("encodeShareChecked", () => {
  it("omits notes when they push the encoded size over the soft max", () => {
    const payload: SharePayloadV1 = {
      ...deckToSharePayload(smallDeck()),
      o: "n".repeat(SHARE_SOFT_MAX),
    };
    const withNotes = encodeShare(payload);
    expect(withNotes.length).toBeGreaterThan(SHARE_SOFT_MAX);

    const result = encodeShareChecked(payload);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.omittedNotes).toBe(true);
    expect(result.encoded.length).toBeLessThanOrEqual(SHARE_SOFT_MAX);
    expect(decodeShare(result.encoded).o).toBeUndefined();
    expect(decodeShare(result.encoded).m).toEqual(payload.m);
  });

  it("keeps notes when the encoded size is within the soft max", () => {
    const payload = deckToSharePayload(smallDeck());
    const result = encodeShareChecked(payload);
    expect(result).toEqual({
      ok: true,
      encoded: encodeShare(payload),
      omittedNotes: false,
    });
  });

  it("refuses when the payload is still over the hard max without notes", () => {
    const payload: SharePayloadV1 = {
      v: 1,
      m: [["x".repeat(SHARE_HARD_MAX), 1]],
      r: [],
      b: [],
      o: "notes that cannot save this",
    };
    expect(encodeShare(withoutOForSize(payload)).length).toBeGreaterThan(
      SHARE_HARD_MAX,
    );
    expect(encodeShareChecked(payload)).toEqual({
      ok: false,
      reason: "too-large",
    });
  });
});

function withoutOForSize(payload: SharePayloadV1): SharePayloadV1 {
  const { o: _o, ...rest } = payload;
  return rest;
}
