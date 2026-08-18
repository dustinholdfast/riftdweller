import type { Card } from "@/types/card";

export interface DeckEntry {
  card: Card;
  quantity: number;
}

export interface Deck {
  id: string;
  name: string;
  legend: Card | null;
  chosenChampion: Card | null;
  main: DeckEntry[];
  runes: DeckEntry[];
  battlefields: Card[];
  createdAt: string;
  updatedAt: string;
  notes?: string;
}

export type DeckZone = "legend" | "champion" | "main" | "runes" | "battlefields";

export interface StoredDeck {
  schemaVersion: 1;
  id: string;
  name: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
  legendId: string | null;
  chosenChampionId: string | null;
  main: { cardId: string; quantity: number }[];
  runes: { cardId: string; quantity: number }[];
  battlefieldIds: string[];
}

export type IssueSeverity = "error" | "warning";

export interface ValidationIssue {
  code: string;
  severity: IssueSeverity;
  message: string;
  cardIds?: string[];
  cardNames?: string[];
}

export interface ValidationResult {
  isLegal: boolean;
  issues: ValidationIssue[];
  counts: {
    main: number;
    mainForLimit: number;
    runes: number;
    battlefields: number;
    hasLegend: boolean;
    hasChampion: boolean;
  };
}

export interface CardIndex {
  byId: Map<string, Card>;
  byName: Map<string, Card[]>;
}

export const MAIN_DECK_SIZE = 40;
export const RUNE_DECK_SIZE = 12;
export const BATTLEFIELD_MAX = 3;
export const MAX_COPIES_BY_NAME = 3;
/** Champion is outside the 40. Keep wired through validateDeck / addCard / mainProgressLabel. */
export const CHOSEN_COUNTS_TOWARD_MAIN = false;
