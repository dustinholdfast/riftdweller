/** Canonical in-app card. Produced only by mapApiCard(). */
export interface Card {
  id: string;
  name: string;
  set_id: string;
  collector_number: number;
  variant: string;
  rarity: string | null;
  faction: string | null;
  domains: string[];
  type: CardType | null;
  orientation: "portrait" | "landscape" | string | null;
  stats: {
    energy: number | null;
    might: number | null;
    power: number | null;
  } | null;
  image: string | null;
  image_thumb: {
    small: string | null;
    medium: string | null;
    large: string | null;
  } | null;
  is_banned: boolean;
  // detail-only; optional on list cards
  description?: string | null;
  flavor_text?: string | null;
  keywords?: string[];
  tags?: string[];
  extras?: Record<string, unknown>;
  // extras.missing === true → hydration stub; not a token
}

export const CARD_TYPES = [
  "Unit",
  "Spell",
  "Gear",
  "Legend",
  "Rune",
  "Battlefield",
] as const;

export type CardType = (typeof CARD_TYPES)[number];

export interface CardFilters {
  sets: string[];
  factions: string[];
  rarities: string[];
  types: string[];
}
