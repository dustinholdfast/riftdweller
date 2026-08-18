import type { ValidationIssue } from "@/types/deck";

export interface BrowserCommand {
  query?: string;
  types?: string[];
  showTokens?: boolean;
}

function q(issue: ValidationIssue): string | undefined {
  return issue.cardNames?.[0] ?? issue.cardIds?.[0];
}

export function issueToBrowserCommand(
  issue: ValidationIssue,
): BrowserCommand | null {
  switch (issue.code) {
    case "missing-legend":
    case "legend-not-legend":
      return { types: ["Legend"], query: q(issue) };
    case "missing-champion":
    case "champion-not-unit":
      return { types: ["Unit"], query: q(issue) };
    case "main-count":
      return { types: ["Unit", "Spell", "Gear"] };
    case "rune-count":
      return { types: ["Rune"] };
    case "battlefield-count-low":
    case "battlefield-count-high":
      return { types: ["Battlefield"], query: q(issue) };
    case "battlefield-duplicate":
    case "copy-limit-main":
    case "wrong-zone":
    case "domain-identity":
    case "banned-card":
    case "champion-tag-mismatch":
    case "missing-card":
      return { query: q(issue) };
    case "token-in-deck":
      return { query: q(issue), showTokens: true };
    case "owned-short":
      // Named lines have cardNames; summary / overflow lines have neither.
      return q(issue) ? { query: q(issue) } : null;
    default:
      return q(issue) ? { query: q(issue) } : null;
  }
}
