import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { issueToBrowserCommand } from "@/lib/browserCommand";
import type { ValidationIssue } from "@/types/deck";

function issue(
  code: string,
  extra: Partial<ValidationIssue> = {},
): ValidationIssue {
  return {
    code,
    severity: "error",
    message: code,
    ...extra,
  };
}

describe("issueToBrowserCommand", () => {
  it("maps missing-legend to the Legend type facet", () => {
    expect(issueToBrowserCommand(issue("missing-legend"))).toEqual({
      types: ["Legend"],
      query: undefined,
    });
  });

  it("maps legend-not-legend to Legend plus the card id query", () => {
    expect(
      issueToBrowserCommand(
        issue("legend-not-legend", { cardIds: ["ogn-001"] }),
      ),
    ).toEqual({ types: ["Legend"], query: "ogn-001" });
  });

  it("maps missing-champion and champion-not-unit to Unit", () => {
    expect(issueToBrowserCommand(issue("missing-champion"))).toEqual({
      types: ["Unit"],
      query: undefined,
    });
    expect(
      issueToBrowserCommand(
        issue("champion-not-unit", { cardIds: ["ogn-010"] }),
      ),
    ).toEqual({ types: ["Unit"], query: "ogn-010" });
  });

  it("maps main-count to Unit/Spell/Gear", () => {
    expect(issueToBrowserCommand(issue("main-count"))).toEqual({
      types: ["Unit", "Spell", "Gear"],
    });
  });

  it("maps rune-count to Rune", () => {
    expect(issueToBrowserCommand(issue("rune-count"))).toEqual({
      types: ["Rune"],
    });
  });

  it("maps battlefield count issues to Battlefield", () => {
    expect(issueToBrowserCommand(issue("battlefield-count-low"))).toEqual({
      types: ["Battlefield"],
      query: undefined,
    });
    expect(
      issueToBrowserCommand(
        issue("battlefield-count-high", { cardIds: ["ogn-bf-1"] }),
      ),
    ).toEqual({ types: ["Battlefield"], query: "ogn-bf-1" });
  });

  it("maps named copy-limit-main to a query from cardNames", () => {
    expect(
      issueToBrowserCommand(
        issue("copy-limit-main", { cardNames: ["Jinx, Demolitionist"] }),
      ),
    ).toEqual({ query: "Jinx, Demolitionist" });
  });

  it("maps domain-identity using cardIds[0]", () => {
    expect(
      issueToBrowserCommand(
        issue("domain-identity", { cardIds: ["ogn-099", "ogn-100"] }),
      ),
    ).toEqual({ query: "ogn-099" });
  });

  it("prefers cardNames over cardIds when both are present", () => {
    expect(
      issueToBrowserCommand(
        issue("banned-card", {
          cardNames: ["Banned Jinx"],
          cardIds: ["ogn-banned"],
        }),
      ),
    ).toEqual({ query: "Banned Jinx" });
  });

  it("maps token-in-deck to query plus showTokens", () => {
    expect(
      issueToBrowserCommand(
        issue("token-in-deck", { cardIds: ["ogn-token"] }),
      ),
    ).toEqual({ query: "ogn-token", showTokens: true });
  });

  it("maps owned-short without names or ids to null", () => {
    expect(issueToBrowserCommand(issue("owned-short"))).toBeNull();
  });

  it("maps owned-short with cardNames to a query", () => {
    expect(
      issueToBrowserCommand(
        issue("owned-short", { cardNames: ["Loose Cannon"] }),
      ),
    ).toEqual({ query: "Loose Cannon" });
  });

  it("falls back to a query for unknown codes when a name or id exists", () => {
    expect(
      issueToBrowserCommand(
        issue("future-code", { cardIds: ["ogn-future"] }),
      ),
    ).toEqual({ query: "ogn-future" });
    expect(issueToBrowserCommand(issue("future-code"))).toBeNull();
  });

  it("maps query-only legality codes without inventing types", () => {
    for (const code of [
      "battlefield-duplicate",
      "wrong-zone",
      "banned-card",
      "champion-tag-mismatch",
      "missing-card",
    ]) {
      expect(
        issueToBrowserCommand(issue(code, { cardIds: ["ogn-x"] })),
      ).toEqual({ query: "ogn-x" });
    }
  });
});

describe("browserCommand module boundary", () => {
  it("imports ValidationIssue only and does not import validateDeck", () => {
    const src = readFileSync(join(process.cwd(), "lib/browserCommand.ts"), "utf8");
    expect(src).toMatch(/import type \{ ValidationIssue \} from ["']@\/types\/deck["']/);
    expect(src).not.toMatch(/validateDeck/);
    expect(src).not.toMatch(/@\/lib\/validation/);
    expect(src).not.toMatch(/binderFacet/);
  });
});
