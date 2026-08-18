"use client";

/* eslint-disable @next/next/no-img-element */

import { useEffect, useState } from "react";
import { getCard } from "@/lib/api";
import { domainColor, primaryDomain } from "@/lib/domain";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { Card } from "@/types/card";

export function CardPreview({
  card,
  onOpenChange,
  onAdd,
}: {
  card: Card | null;
  onOpenChange: (open: boolean) => void;
  onAdd?: (card: Card) => void;
}) {
  const [detail, setDetail] = useState<Card | null>(null);

  useEffect(() => {
    if (!card) {
      setDetail(null);
      return;
    }
    setDetail(null);
    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      return;
    }
    let cancelled = false;
    getCard(card.id)
      .then((full) => {
        if (!cancelled) setDetail(full);
      })
      .catch(() => {
        // offline / failed detail stays on the list row
      });
    return () => {
      cancelled = true;
    };
  }, [card]);

  const shown = detail ?? card;
  const src =
    shown?.image_thumb?.large ?? shown?.image ?? shown?.image_thumb?.medium;
  const domain = shown ? primaryDomain(shown) : "Colorless";

  return (
    <Dialog open={card != null} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        {shown ? (
          <>
            <DialogHeader>
              <DialogTitle>{shown.name}</DialogTitle>
              <DialogDescription>
                {shown.type ?? "Unknown"} · {shown.set_id} #
                {shown.collector_number}
                {shown.rarity ? ` · ${shown.rarity}` : ""}
                {shown.variant ? ` · ${shown.variant}` : ""}
              </DialogDescription>
            </DialogHeader>
            <div className="grid gap-3 sm:grid-cols-[minmax(0,11rem)_1fr]">
              <div className="overflow-hidden rounded-lg bg-muted">
                {src ? (
                  <img
                    src={src}
                    alt={shown.name}
                    className="w-full object-cover"
                  />
                ) : (
                  <div className="flex aspect-[5/7] items-center justify-center p-3 text-center text-sm text-muted-foreground">
                    {shown.name}
                  </div>
                )}
              </div>
              <div className="flex min-w-0 flex-col gap-2 text-sm">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span
                    className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium text-white"
                    style={{ backgroundColor: domainColor(domain) }}
                  >
                    {domain}
                  </span>
                  {shown.domains.map((d) => (
                    <Badge key={d} variant="outline">
                      {d}
                    </Badge>
                  ))}
                  {shown.is_banned ? (
                    <Badge variant="destructive">Banned</Badge>
                  ) : null}
                </div>
                <div className="text-muted-foreground">
                  {shown.stats
                    ? `Energy ${shown.stats.energy ?? "—"} · Might ${shown.stats.might ?? "—"} · Power ${shown.stats.power ?? "—"}`
                    : "No stats"}
                </div>
                {shown.keywords && shown.keywords.length > 0 ? (
                  <p>
                    <span className="text-muted-foreground">Keywords: </span>
                    {shown.keywords.join(", ")}
                  </p>
                ) : null}
                {shown.description ? (
                  <p className="leading-relaxed whitespace-pre-wrap">
                    {shown.description}
                  </p>
                ) : (
                  <p className="text-muted-foreground">
                    Rules text loads when online.
                  </p>
                )}
                <p className="font-mono text-xs text-muted-foreground">
                  {shown.id}
                </p>
              </div>
            </div>
            {onAdd ? (
              <DialogFooter>
                <Button type="button" onClick={() => onAdd(shown)}>
                  Add to deck
                </Button>
              </DialogFooter>
            ) : null}
          </>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
