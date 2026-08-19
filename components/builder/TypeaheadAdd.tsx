"use client";

import { useEffect, useId, useMemo, useState, type KeyboardEvent } from "react";
import {
  DEFAULT_FILTERS,
  filterAndSortCards,
} from "@/components/builder/CardBrowser";
import { Input } from "@/components/ui/input";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { cn } from "@/lib/utils";
import type { Card } from "@/types/card";

export const TYPEAHEAD_LIMIT = 8;

export function typeaheadHits(pool: Card[], query: string): Card[] {
  if (!query.trim()) return [];
  return filterAndSortCards(pool, query, DEFAULT_FILTERS).slice(
    0,
    TYPEAHEAD_LIMIT,
  );
}

function isQueryRefinement(query: string, base: string): boolean {
  const q = query.trim().toLowerCase();
  const b = base.trim().toLowerCase();
  return q.length > 0 && b.length > 0 && q.startsWith(b);
}

export function TypeaheadAdd({
  cards,
  onAdd,
}: {
  cards: Card[];
  onAdd: (card: Card, shift: boolean) => void;
}) {
  const listboxId = useId();
  const [query, setQuery] = useState("");
  const [committed, setCommitted] = useState("");
  const [open, setOpen] = useState(false);
  const [highlight, setHighlight] = useState(0);
  const debouncedQuery = useDebouncedValue(query, 150);

  useEffect(() => {
    setCommitted(debouncedQuery);
  }, [debouncedQuery]);

  const hits = useMemo(() => {
    if (!committed.trim()) return [];
    return typeaheadHits(cards, committed);
  }, [cards, committed]);

  useEffect(() => {
    setHighlight(0);
  }, [hits]);

  const showList =
    open && isQueryRefinement(query, committed) && hits.length > 0;
  const active = hits[highlight] ?? hits[0];

  function clearQuery() {
    setQuery("");
    setCommitted("");
    setOpen(false);
    setHighlight(0);
  }

  function add(card: Card, shift: boolean) {
    onAdd(card, shift);
    clearQuery();
  }

  function handleKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Escape") {
      if (open) e.preventDefault();
      setOpen(false);
      return;
    }
    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (!open) {
        setOpen(true);
        return;
      }
      if (!showList) return;
      setHighlight((i) => (i + 1) % hits.length);
      return;
    }
    if (e.key === "ArrowUp") {
      e.preventDefault();
      if (!open) {
        setOpen(true);
        return;
      }
      if (!showList) return;
      setHighlight((i) => (i - 1 + hits.length) % hits.length);
      return;
    }
    if (e.key === "Enter") {
      const card = showList
        ? (hits[highlight] ?? hits[0])
        : typeaheadHits(cards, query)[0];
      if (!card) return;
      e.preventDefault();
      add(card, e.shiftKey);
    }
  }

  return (
    <div
      className="relative"
      onBlur={(e) => {
        const next = e.relatedTarget;
        if (next instanceof Node && e.currentTarget.contains(next)) return;
        setOpen(false);
      }}
    >
      <Input
        value={query}
        onChange={(e) => {
          const next = e.target.value;
          setQuery(next);
          setOpen(true);
          if (!next.trim()) setCommitted("");
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={handleKeyDown}
        placeholder="Add by name…"
        aria-label="Add card by name"
        role="combobox"
        aria-expanded={showList}
        aria-controls={listboxId}
        aria-autocomplete="list"
        aria-activedescendant={
          showList && active ? `${listboxId}-${active.id}` : undefined
        }
        autoComplete="off"
        spellCheck={false}
      />
      {showList ? (
        <ul
          id={listboxId}
          role="listbox"
          className="absolute z-10 mt-1 max-h-64 w-full overflow-auto rounded-md border bg-popover p-1 text-popover-foreground shadow-md"
        >
          {hits.map((card, i) => (
            <li
              key={card.id}
              id={`${listboxId}-${card.id}`}
              role="option"
              aria-selected={i === highlight}
              className={cn(
                "cursor-pointer rounded-sm px-2 py-1.5 text-sm",
                i === highlight && "bg-accent text-accent-foreground",
              )}
              onMouseEnter={() => setHighlight(i)}
              onMouseDown={(e) => {
                e.preventDefault();
                add(card, e.shiftKey);
              }}
            >
              <span>{card.name}</span>
              <span className="text-muted-foreground">
                {" "}
                · {card.set_id}
                {card.type ? ` · ${card.type}` : ""}
              </span>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
