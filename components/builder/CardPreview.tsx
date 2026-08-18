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
  const src = shown?.image_thumb?.large ?? shown?.image;
  const domain = shown ? primaryDomain(shown) : "Colorless";

  return (
    <Dialog open={card != null} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-3xl">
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
            <div className="grid gap-3 sm:grid-cols-[minmax(0,16rem)_1fr]">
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
                {shown.stats ? (
                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        ["Energy", shown.stats.energy],
                        ["Might", shown.stats.might],
                        ["Power", shown.stats.power],
                      ] as const
                    ).map(([label, value]) => (
                      <div
                        key={label}
                        className="rounded-md bg-muted px-2 py-1.5 text-center"
                      >
                        <div className="text-xs text-muted-foreground">
                          {label}
                        </div>
                        <div className="font-medium">{value ?? "—"}</div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-muted-foreground">No stats</div>
                )}
                {shown.keywords && shown.keywords.length > 0 ? (
                  <div className="flex flex-wrap gap-1">
                    {shown.keywords.map((keyword) => (
                      <Badge key={keyword} variant="secondary">
                        {keyword}
                      </Badge>
                    ))}
                  </div>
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
                {shown.flavor_text ? (
                  <p className="italic text-muted-foreground">
                    {shown.flavor_text}
                  </p>
                ) : null}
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
