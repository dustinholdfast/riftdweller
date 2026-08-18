import type { Card } from "@/types/card";

export const DOMAINS = [
  "fury",
  "calm",
  "mind",
  "body",
  "chaos",
  "order",
] as const;

export function normalizeDomain(s: string): string {
  return s.trim().toLowerCase();
}

export function isColorless(card: Card): boolean {
  if (!card.domains.length) return true;
  return card.domains.every((d) => normalizeDomain(d) === "colorless");
}

export function identitySet(legend: Card | null): Set<string> | null {
  if (!legend) return null;
  return new Set(
    legend.domains.map(normalizeDomain).filter((d) => d !== "colorless"),
  );
}

/** true iff every non-colorless domain is inside identity. */
export function cardMatchesIdentity(card: Card, identity: Set<string>): boolean {
  if (isColorless(card)) return true;
  return card.domains
    .map(normalizeDomain)
    .filter((d) => d !== "colorless")
    .every((d) => identity.has(d));
}
