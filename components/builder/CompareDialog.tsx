"use client";

import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { getCardPoolState, indexCards } from "@/lib/cardPool";
import { compareStored, type CompareRow } from "@/lib/compare";
import { useDeckStore } from "@/store/deckStore";
import type { DeckZone, StoredDeck } from "@/types/deck";

const ZONE_LABEL: Record<DeckZone, string> = {
  legend: "Legend",
  champion: "Champion",
  main: "Main",
  runes: "Runes",
  battlefields: "Battlefields",
};

function deckLabel(deck: StoredDeck): string {
  return deck.name.trim() || "Untitled Deck";
}

function defaultPair(
  saved: StoredDeck[],
  activeSavedId: string | null,
): { a: string; b: string } {
  const listed = [...saved].sort((x, y) =>
    y.updatedAt.localeCompare(x.updatedAt),
  );
  const a = listed.find((d) => d.id === activeSavedId) ?? listed[0];
  const b = listed.find((d) => d.id !== a?.id);
  return { a: a?.id ?? "", b: b?.id ?? "" };
}

export function CompareDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const saved = useDeckStore((s) => s.saved);
  const activeSavedId = useDeckStore((s) => s.activeSavedId);
  const [idA, setIdA] = useState("");
  const [idB, setIdB] = useState("");

  const listed = useMemo(
    () =>
      [...saved].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
    [saved],
  );

  useEffect(() => {
    if (!open) return;
    const pair = defaultPair(saved, activeSavedId);
    setIdA(pair.a);
    setIdB(pair.b);
  }, [open, saved, activeSavedId]);

  const storedA = saved.find((d) => d.id === idA) ?? null;
  const storedB = saved.find((d) => d.id === idB) ?? null;

  const rows = useMemo((): CompareRow[] => {
    if (!storedA || !storedB) return [];
    return compareStored(
      storedA,
      storedB,
      indexCards(getCardPoolState().cards),
    );
  }, [storedA, storedB]);

  const nameA = storedA ? deckLabel(storedA) : "A";
  const nameB = storedB ? deckLabel(storedB) : "B";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Compare decks</DialogTitle>
          <DialogDescription>
            Name and quantity differences across Legend, Champion, Main, Runes,
            and Battlefields.
          </DialogDescription>
        </DialogHeader>
        {saved.length < 2 ? (
          <p className="text-sm text-muted-foreground">
            Save at least two decks to compare.
          </p>
        ) : (
          <>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="grid gap-1.5">
                <Label htmlFor="compare-deck-a">Deck A</Label>
                <Select value={idA} onValueChange={setIdA}>
                  <SelectTrigger id="compare-deck-a" className="w-full">
                    <SelectValue placeholder="Select a deck" />
                  </SelectTrigger>
                  <SelectContent>
                    {listed.map((deck) => (
                      <SelectItem key={deck.id} value={deck.id}>
                        {deckLabel(deck)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="compare-deck-b">Deck B</Label>
                <Select value={idB} onValueChange={setIdB}>
                  <SelectTrigger id="compare-deck-b" className="w-full">
                    <SelectValue placeholder="Select a deck" />
                  </SelectTrigger>
                  <SelectContent>
                    {listed.map((deck) => (
                      <SelectItem key={deck.id} value={deck.id}>
                        {deckLabel(deck)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            {rows.length === 0 ? (
              <p className="text-sm text-muted-foreground">No differences.</p>
            ) : (
              <div className="max-h-72 overflow-auto rounded-lg border">
                <table className="w-full text-sm">
                  <thead className="sticky top-0 bg-muted/80 text-left text-xs text-muted-foreground">
                    <tr>
                      <th className="px-2 py-1.5 font-medium">Zone</th>
                      <th className="px-2 py-1.5 font-medium">Name</th>
                      <th className="px-2 py-1.5 text-right font-medium">
                        {nameA}
                      </th>
                      <th className="px-2 py-1.5 text-right font-medium">
                        {nameB}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((row) => (
                      <tr
                        key={`${row.zone}:${row.name}`}
                        className="border-t"
                      >
                        <td className="px-2 py-1.5 text-muted-foreground">
                          {ZONE_LABEL[row.zone]}
                        </td>
                        <td className="px-2 py-1.5">{row.name}</td>
                        <td className="px-2 py-1.5 text-right tabular-nums">
                          {row.qtyA}
                        </td>
                        <td className="px-2 py-1.5 text-right tabular-nums">
                          {row.qtyB}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
          >
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
