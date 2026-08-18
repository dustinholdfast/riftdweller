"use client";

import { useEffect, useMemo, useState } from "react";
import { CardFilters, type BrowserFilters } from "@/components/builder/CardFilters";
import { CardGrid } from "@/components/builder/CardGrid";
import { CardSearch } from "@/components/builder/CardSearch";
import { filterAndSortCards } from "@/components/builder/CardBrowser";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { getFilters } from "@/lib/api";
import { applyOwnershipFacet, type OwnershipFacet } from "@/lib/collection";
import { DOMAINS } from "@/lib/domain";
import { useCollectionStore } from "@/store/collectionStore";
import { CARD_TYPES, type Card, type CardFilters as SeedFilters } from "@/types/card";

const EMPTY_OWNED: { cardId: string; quantity: number }[] = [];

const DEFAULT_FILTERS: BrowserFilters = {
  sets: [],
  factions: [],
  rarities: [],
  types: [],
  showVariants: false,
  showTokens: false,
  sort: "name",
};

export function CollectionBrowser({
  cards,
  onPreview,
  onShowVariantsChange,
}: {
  cards: Card[];
  onPreview: (card: Card) => void;
  onShowVariantsChange: (showVariants: boolean, showTokens: boolean) => void;
}) {
  const [query, setQuery] = useState("");
  const debouncedQuery = useDebouncedValue(query, 150);
  const [filters, setFilters] = useState<BrowserFilters>(DEFAULT_FILTERS);
  const [facet, setFacet] = useState<OwnershipFacet>("all");
  const [seeded, setSeeded] = useState<SeedFilters>({
    sets: [],
    factions: [],
    rarities: [],
    types: [],
  });
  const owned = useCollectionStore((s) =>
    facet === "all" ? EMPTY_OWNED : s.owned,
  );

  useEffect(() => {
    onShowVariantsChange(filters.showVariants, filters.showTokens);
  }, [filters.showVariants, filters.showTokens, onShowVariantsChange]);

  useEffect(() => {
    let cancelled = false;
    getFilters()
      .then((next) => {
        if (!cancelled) setSeeded(next);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const byId = useMemo(() => {
    const m = new Map<string, number>();
    for (const row of owned) m.set(row.cardId, row.quantity);
    return m;
  }, [owned]);

  const options = useMemo(() => {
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
      sets: [...sets].sort(),
      factions: [...DOMAINS, "colorless"].filter((d) => factions.has(d)),
      rarities: [...rarities],
      types: CARD_TYPES.filter((t) => types.has(t) || seeded.types.includes(t)),
    };
  }, [cards, seeded]);

  const visible = useMemo(() => {
    const filtered = filterAndSortCards(cards, debouncedQuery, filters);
    return applyOwnershipFacet(filtered, facet, byId);
  }, [cards, debouncedQuery, filters, facet, byId]);

  return (
    <section className="flex min-h-0 flex-col gap-3">
      <CardSearch value={query} onChange={setQuery} />
      <CardFilters filters={filters} options={options} onChange={setFilters} />
      <Tabs value={facet} onValueChange={(v) => setFacet(v as OwnershipFacet)}>
        <TabsList>
          <TabsTrigger value="all">All</TabsTrigger>
          <TabsTrigger value="owned">Owned</TabsTrigger>
          <TabsTrigger value="missing">Missing</TabsTrigger>
        </TabsList>
      </Tabs>
      <p className="text-xs text-muted-foreground">
        {visible.length} of {cards.length} cards
      </p>
      <CardGrid
        cards={visible}
        onPreview={onPreview}
        ownedMode="id"
        showStepper
      />
    </section>
  );
}
