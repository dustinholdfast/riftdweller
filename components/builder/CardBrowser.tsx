"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  CardFilters,
  type BrowserFilters,
  type FilterOptions,
} from "@/components/builder/CardFilters";
import { CardGrid } from "@/components/builder/CardGrid";
import { CardSearch } from "@/components/builder/CardSearch";
import {
  QUICK_ADD_BAR_OFFSET,
  QuickAddBar,
} from "@/components/builder/QuickAddBar";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { getFilters } from "@/lib/api";
import type { BrowserCommand } from "@/lib/browserCommand";
import { isHiddenVariant, isNonConstructed } from "@/lib/card";
import { applyBinderFacet, type BinderFacet } from "@/lib/collection";
import { DOMAINS } from "@/lib/domain";
import { useCollectionStore } from "@/store/collectionStore";
import { useDeckStore } from "@/store/deckStore";
import { CARD_TYPES, type Card, type CardFilters as SeedFilters } from "@/types/card";

export const DEFAULT_FILTERS: BrowserFilters = {
  sets: [],
  factions: [],
  rarities: [],
  types: [],
  showVariants: false,
  showTokens: false,
  sort: "name",
};

const RARITY_ORDER = ["common", "uncommon", "rare", "epic", "showcase"];
const FACTION_ORDER = [...DOMAINS, "colorless"];

export function CardBrowser({
  cards,
  onAdd,
  onPreview,
  onSetChampion,
  intent,
  onIntentConsumed,
  showQuickAdd = false,
}: {
  cards: Card[];
  onAdd: (card: Card, shift: boolean) => void;
  onPreview: (card: Card) => void;
  onSetChampion: (card: Card) => void;
  intent?: BrowserCommand | null;
  onIntentConsumed?: () => void;
  showQuickAdd?: boolean;
}) {
  const [query, setQuery] = useState("");
  const debouncedQuery = useDebouncedValue(query, 150);
  const [filters, setFilters] = useState<BrowserFilters>(DEFAULT_FILTERS);
  const [facet, setFacet] = useState<BinderFacet>("all");
  const [seeded, setSeeded] = useState<SeedFilters>({
    sets: [],
    factions: [],
    rarities: [],
    types: [],
  });
  const isTracking = useCollectionStore((s) => s.isTracking);
  const generation = useCollectionStore((s) => s.generation);
  const index = useCollectionStore((s) => s.index);
  void generation;
  const deck = useDeckStore((s) => s.deck);
  const [focused, setFocused] = useState<Card | null>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const onIntentConsumedRef = useRef(onIntentConsumed);
  onIntentConsumedRef.current = onIntentConsumed;

  const handlePreview = useCallback(
    (card: Card) => {
      setFocused(card);
      onPreview(card);
    },
    [onPreview],
  );

  useEffect(() => {
    let cancelled = false;
    getFilters()
      .then((next) => {
        if (!cancelled) setSeeded(next);
      })
      .catch(() => {
        // Offline: facet values come from the cached pool.
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!intent) return;
    if (intent.query != null) setQuery(intent.query);
    if (intent.types || intent.showTokens) {
      setFilters((prev) => ({
        ...prev,
        ...(intent.types ? { types: intent.types } : {}),
        ...(intent.showTokens ? { showTokens: true } : {}),
      }));
    }
    searchInputRef.current?.focus();
    onIntentConsumedRef.current?.();
  }, [intent]);

  const options = useMemo(
    () => optionsFromPool(cards, seeded),
    [cards, seeded],
  );

  const visible = useMemo(() => {
    const filtered = filterAndSortCards(cards, debouncedQuery, filters);
    return applyBinderFacet(filtered, isTracking ? facet : "all", index, deck);
  }, [cards, debouncedQuery, filters, isTracking, facet, index, deck]);

  return (
    <section className="flex min-h-0 flex-col gap-3">
      <CardSearch value={query} onChange={setQuery} inputRef={searchInputRef} />
      <CardFilters filters={filters} options={options} onChange={setFilters} />
      {isTracking ? (
        <Tabs value={facet} onValueChange={(v) => setFacet(v as BinderFacet)}>
          <TabsList>
            <TabsTrigger value="all">All</TabsTrigger>
            <TabsTrigger value="owned">Owned</TabsTrigger>
            <TabsTrigger value="short">Short</TabsTrigger>
          </TabsList>
        </Tabs>
      ) : null}
      <p className="text-xs text-muted-foreground">
        {visible.length} of {cards.length} cards
      </p>
      <CardGrid
        cards={visible}
        onAdd={showQuickAdd ? undefined : onAdd}
        onSelect={showQuickAdd ? setFocused : undefined}
        selectedId={showQuickAdd ? focused?.id : undefined}
        onPreview={handlePreview}
        onSetChampion={onSetChampion}
        ownedMode="name"
        className={showQuickAdd ? "min-h-0" : undefined}
        reserveBottom={showQuickAdd ? QUICK_ADD_BAR_OFFSET : undefined}
      />
      {showQuickAdd ? <QuickAddBar card={focused} onAdd={onAdd} /> : null}
    </section>
  );
}

export function filterAndSortCards(
  cards: Card[],
  query: string,
  filters: BrowserFilters,
): Card[] {
  const q = query.trim().toLowerCase();
  const sets = new Set(filters.sets.map((s) => s.toLowerCase()));
  const factions = new Set(filters.factions.map((s) => s.toLowerCase()));
  const rarities = new Set(filters.rarities.map((s) => s.toLowerCase()));
  const types = new Set(filters.types.map((s) => s.toLowerCase()));

  const next = cards.filter((card) => {
    if (q) {
      const name = card.name.toLowerCase();
      const id = card.id.toLowerCase();
      if (!name.includes(q) && !id.includes(q)) return false;
    }
    if (sets.size > 0 && !sets.has(card.set_id.toLowerCase())) return false;
    if (rarities.size > 0) {
      if (!card.rarity || !rarities.has(card.rarity.toLowerCase())) return false;
    }
    if (types.size > 0) {
      if (!card.type || !types.has(card.type.toLowerCase())) return false;
    }
    if (factions.size > 0) {
      const factionHit =
        (card.faction != null && factions.has(card.faction.toLowerCase())) ||
        card.domains.some((d) => factions.has(d.toLowerCase()));
      if (!factionHit) return false;
    }
    if (isNonConstructed(card)) {
      if (!filters.showTokens) return false;
    } else if (isHiddenVariant(card, filters.showVariants)) {
      return false;
    }
    return true;
  });

  next.sort((a, b) => compareCards(a, b, filters.sort));
  return next;
}

function compareCards(a: Card, b: Card, sort: BrowserFilters["sort"]): number {
  if (sort === "energy") {
    const ea = a.stats?.energy;
    const eb = b.stats?.energy;
    if (ea == null && eb == null) return a.name.localeCompare(b.name);
    if (ea == null) return 1;
    if (eb == null) return -1;
    if (ea !== eb) return ea - eb;
    return a.name.localeCompare(b.name);
  }
  if (sort === "set") {
    const setCmp = a.set_id.localeCompare(b.set_id);
    if (setCmp !== 0) return setCmp;
    if (a.collector_number !== b.collector_number) {
      return a.collector_number - b.collector_number;
    }
    return a.name.localeCompare(b.name);
  }
  return a.name.localeCompare(b.name);
}

function optionsFromPool(cards: Card[], seeded: SeedFilters): FilterOptions {
  const sets = new Set<string>(seeded.sets);
  const factions = new Set<string>(seeded.factions.map((s) => s.toLowerCase()));
  const rarities = new Set<string>(seeded.rarities.map((s) => s.toLowerCase()));
  const types = new Set<string>(seeded.types);

  for (const card of cards) {
    if (card.set_id) sets.add(card.set_id);
    if (card.faction) factions.add(card.faction.toLowerCase());
    for (const domain of card.domains) factions.add(domain.toLowerCase());
    if (card.rarity) rarities.add(card.rarity.toLowerCase());
    if (card.type) types.add(card.type);
  }

  return {
    sets: ordered([...sets], []),
    factions: ordered([...factions], FACTION_ORDER),
    rarities: ordered([...rarities], RARITY_ORDER),
    types: ordered([...types], CARD_TYPES),
  };
}

function ordered(values: string[], preferred: readonly string[]): string[] {
  const lower = new Map(values.map((v) => [v.toLowerCase(), v]));
  const out: string[] = [];
  for (const pref of preferred) {
    const hit = lower.get(pref.toLowerCase());
    if (hit != null) {
      out.push(hit);
      lower.delete(pref.toLowerCase());
    }
  }
  const rest = [...lower.values()].sort((a, b) => a.localeCompare(b));
  return [...out, ...rest];
}
