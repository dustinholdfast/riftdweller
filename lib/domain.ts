import type { Card } from "@/types/card";

export const DOMAINS = [
  "fury",
  "calm",
  "mind",
  "body",
  "chaos",
  "order",
] as const;

export const DOMAIN_HEX: Record<string, string> = {
  fury: "#e11d48",
  calm: "#22c55e",
  mind: "#3b82f6",
  body: "#f97316",
  chaos: "#a855f7",
  order: "#eab308",
  colorless: "#94a3b8",
};

export function domainColor(domain: string): string {
  return DOMAIN_HEX[normalizeDomain(domain)] ?? DOMAIN_HEX.colorless;
}

/** First non-colorless domain, else Colorless. */
export function primaryDomain(card: Card): string {
  const hit = card.domains.find((d) => normalizeDomain(d) !== "colorless");
  return hit ?? card.domains[0] ?? "Colorless";
}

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
