import type { CardFilters } from "@/types/card";

export interface CardStatsRead {
  energy: number | null;
  might: number | null;
  power: number | null;
}

export interface ImageThumbnails {
  small: string | null;
  medium: string | null;
  large: string | null;
}

export interface CardArtRead {
  image: string | null;
  image_thumb: ImageThumbnails | null;
  artist: string | null;
}

/** List-row payload from GET /api/cards (`CardSummaryRead`). */
export interface CardSummaryRead {
  id: string;
  name: string;
  set_id: string;
  collector_number: number;
  variant?: string;
  rarity?: string | null;
  faction?: string | null;
  domains?: string[];
  type?: string | null;
  orientation?: string | null;
  stats?: CardStatsRead | null;
  image?: string | null;
  image_thumb?: ImageThumbnails | null;
  image_blur_data_url?: string | null;
  is_banned?: boolean;
}

/** Detail payload from GET /api/cards/{id} (`CardRead`). */
export interface CardRead extends CardSummaryRead {
  description?: string | null;
  flavor_text?: string | null;
  art?: CardArtRead | null;
  keywords?: string[];
  tags?: string[];
  prev_card_id?: string | null;
  next_card_id?: string | null;
}

export type CardFiltersRead = CardFilters;

export type CardSortOrder = "default" | "name_asc" | "rarity_asc";

export interface ListCardsQuery {
  q?: string;
  set_id?: string;
  faction?: string;
  rarity?: string;
  type?: string;
  is_banned?: boolean;
  sort?: CardSortOrder;
  limit?: number;
  offset?: number;
}
