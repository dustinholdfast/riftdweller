import { mainCountForLimit } from "@/lib/deck";
import { cardMatchesIdentity, identitySet } from "@/lib/domain";
import {
  isHydrationStub,
  isNonConstructed,
  mainNameCounts,
  matchChosenChampion,
  normalizeCardName,
} from "@/lib/card";
import {
  BATTLEFIELD_MAX,
  CHOSEN_COUNTS_TOWARD_MAIN,
  MAIN_DECK_SIZE,
  MAX_COPIES_BY_NAME,
  RUNE_DECK_SIZE,
  type Deck,
  type ValidationIssue,
  type ValidationResult,
} from "@/types/deck";
import type { Card } from "@/types/card";

const MAIN_TYPES = new Set(["Unit", "Spell", "Gear"]);

export const ACTIONABLE_WARNING_CODES = new Set([
  "banned-card",
  "battlefield-count-low",
  "champion-tag-mismatch",
  "owned-short",
]);

export function bannerState(
  result: ValidationResult,
): "legal" | "warning" | "illegal" {
  if (!result.isLegal) return "illegal";
  if (
    result.issues.some(
      (i) => i.severity === "warning" && ACTIONABLE_WARNING_CODES.has(i.code),
    )
  ) {
    return "warning";
  }
  return "legal";
}

export function validateDeck(
  deck: Deck,
  opts?: { chosenCountsTowardMain?: boolean },
): ValidationResult {
  const chosenCounts = opts?.chosenCountsTowardMain ?? CHOSEN_COUNTS_TOWARD_MAIN;
  const issues: ValidationIssue[] = [];
  const main = deck.main.reduce((n, e) => n + e.quantity, 0);
  const mainForLimit = mainCountForLimit(deck, chosenCounts);
  const runes = deck.runes.reduce((n, e) => n + e.quantity, 0);

  const pushMissing = (card: Card) => {
    issues.push({
      code: "missing-card",
      severity: "error",
      message: `Card ${card.id} is not in the cached pool.`,
      cardIds: [card.id],
    });
  };

  if (!deck.legend) {
    issues.push({
      code: "missing-legend",
      severity: "error",
      message: "Select a Legend.",
    });
  } else if (isHydrationStub(deck.legend)) {
    pushMissing(deck.legend);
  } else if (deck.legend.type !== "Legend") {
    issues.push({
      code: "legend-not-legend",
      severity: "error",
      message: `${deck.legend.name} is not a Legend.`,
      cardIds: [deck.legend.id],
    });
  }

  if (!deck.chosenChampion) {
    issues.push({
      code: "missing-champion",
      severity: "error",
      message: "Select a Chosen Champion.",
    });
  } else if (isHydrationStub(deck.chosenChampion)) {
    pushMissing(deck.chosenChampion);
  } else if (deck.chosenChampion.type !== "Unit") {
    issues.push({
      code: "champion-not-unit",
      severity: "error",
      message: "Chosen Champion must be a Unit.",
      cardIds: [deck.chosenChampion.id],
    });
  } else {
    const m = matchChosenChampion(deck.legend, deck.chosenChampion);
    if (m === "mismatch") {
      issues.push({
        code: "champion-tag-mismatch",
        severity: "warning",
        message: `${deck.chosenChampion.name} does not share a champion tag with ${deck.legend?.name}.`,
      });
    }
  }

  if (mainForLimit !== MAIN_DECK_SIZE) {
    issues.push({
      code: "main-count",
      severity: "error",
      message: `Main Deck is ${mainForLimit}/40.`,
    });
  }
  if (runes !== RUNE_DECK_SIZE) {
    issues.push({
      code: "rune-count",
      severity: "error",
      message: `Rune Deck is ${runes}/12.`,
    });
  }
  if (deck.battlefields.length < 3) {
    issues.push({
      code: "battlefield-count-low",
      severity: "warning",
      message: `Select ${3 - deck.battlefields.length} more Battlefield(s) (3 typical).`,
    });
  }
  if (deck.battlefields.length > BATTLEFIELD_MAX) {
    issues.push({
      code: "battlefield-count-high",
      severity: "error",
      message: "At most 3 Battlefields.",
    });
  }

  const seenBfNames = new Set<string>();
  for (const bf of deck.battlefields) {
    if (isHydrationStub(bf)) {
      pushMissing(bf);
      continue;
    }
    const key = normalizeCardName(bf.name);
    if (seenBfNames.has(key)) {
      issues.push({
        code: "battlefield-duplicate",
        severity: "error",
        message: `Duplicate Battlefield ${bf.name}.`,
        cardIds: [bf.id],
      });
    }
    seenBfNames.add(key);
    if (bf.type !== "Battlefield") {
      issues.push({
        code: "wrong-zone",
        severity: "error",
        message: `${bf.name} (${bf.type ?? "unknown"}) cannot go in Battlefields.`,
        cardIds: [bf.id],
      });
    }
  }

  for (const [name, qty] of mainNameCounts(deck)) {
    if (qty > MAX_COPIES_BY_NAME) {
      issues.push({
        code: "copy-limit-main",
        severity: "error",
        message: `${name} has ${qty} copies in Main + Chosen Champion (max 3).`,
        cardNames: [name],
      });
    }
  }

  const identity =
    deck.legend && !isHydrationStub(deck.legend)
      ? identitySet(deck.legend)
      : null;

  const checkCard = (card: Card) => {
    if (isHydrationStub(card)) {
      pushMissing(card);
      return;
    }
    if (isNonConstructed(card)) {
      issues.push({
        code: "token-in-deck",
        severity: "error",
        message: `${card.name} is not legal in constructed.`,
        cardIds: [card.id],
      });
      return;
    }
    if (identity && !cardMatchesIdentity(card, identity)) {
      issues.push({
        code: "domain-identity",
        severity: "error",
        message: `${card.name} (${card.domains.join("/")}) is outside ${deck.legend!.name}'s identity.`,
        cardIds: [card.id],
      });
    }
    if (card.is_banned) {
      issues.push({
        code: "banned-card",
        severity: "warning",
        message: `${card.name} is marked banned.`,
        cardIds: [card.id],
      });
    }
  };

  for (const e of deck.main) {
    if (!isHydrationStub(e.card) && (!e.card.type || !MAIN_TYPES.has(e.card.type))) {
      issues.push({
        code: "wrong-zone",
        severity: "error",
        message: `${e.card.name} (${e.card.type ?? "unknown"}) cannot go in the Main Deck.`,
        cardIds: [e.card.id],
      });
    }
    checkCard(e.card);
  }
  for (const e of deck.runes) {
    if (!isHydrationStub(e.card) && e.card.type !== "Rune") {
      issues.push({
        code: "wrong-zone",
        severity: "error",
        message: `${e.card.name} is not a Rune.`,
        cardIds: [e.card.id],
      });
    }
    checkCard(e.card);
  }
  if (deck.chosenChampion && !isHydrationStub(deck.chosenChampion)) {
    checkCard(deck.chosenChampion);
  }

  return {
    isLegal: issues.every((i) => i.severity !== "error"),
    issues,
    counts: {
      main,
      mainForLimit,
      runes,
      battlefields: deck.battlefields.length,
      hasLegend: !!deck.legend,
      hasChampion: !!deck.chosenChampion,
    },
  };
}
