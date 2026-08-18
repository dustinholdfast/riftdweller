"use client";

import { BarChart3 } from "lucide-react";
import { DomainPie } from "@/components/builder/DomainPie";
import { EnergyCurve } from "@/components/builder/EnergyCurve";
import { mainProgressLabel } from "@/lib/deck";
import { cn } from "@/lib/utils";
import { useDeckStore } from "@/store/deckStore";

export function DeckStats({ className }: { className?: string }) {
  const deck = useDeckStore((s) => s.deck);

  return (
    <section className={cn("rounded-xl border border-border bg-card p-3", className)}>
      <header className="mb-3 flex items-center gap-1.5">
        <BarChart3 className="size-3.5 text-muted-foreground" />
        <h3 className="text-sm font-medium">Stats</h3>
        <span className="ml-auto text-xs tabular-nums text-muted-foreground">
          Main {mainProgressLabel(deck)}
        </span>
      </header>
      <div className="flex flex-col gap-4">
        <DomainPie deck={deck} />
        <EnergyCurve deck={deck} />
      </div>
    </section>
  );
}
