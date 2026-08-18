"use client";

import { useState } from "react";
import { Download, RefreshCw } from "lucide-react";
import { DeckSwitcher } from "@/components/builder/DeckSwitcher";
import { ExportModal } from "@/components/builder/ExportModal";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import type { CardCacheMeta } from "@/lib/cardPool";
import { useDeckStore } from "@/store/deckStore";

export function BuilderHeader({
  cacheMeta,
  refreshing,
  progress,
  poolSize,
  onRefresh,
}: {
  cacheMeta: CardCacheMeta | null;
  refreshing: boolean;
  progress: { n: number; total: number } | null;
  poolSize: number;
  onRefresh: () => void;
}) {
  const name = useDeckStore((s) => s.deck.name);
  const renameDeck = useDeckStore((s) => s.renameDeck);
  const [exportOpen, setExportOpen] = useState(false);

  return (
    <header className="border-b bg-background/95 backdrop-blur">
      <div className="mx-auto flex w-full max-w-[1600px] flex-wrap items-center gap-2 px-4 py-2">
        <h1 className="text-lg font-semibold tracking-tight">Riftdweller</h1>
        <Separator orientation="vertical" className="hidden h-5 sm:block" />
        <Input
          value={name}
          onChange={(e) => renameDeck(e.target.value)}
          aria-label="Deck name"
          placeholder="Untitled Deck"
          className="h-8 max-w-56"
        />
        <DeckSwitcher />
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setExportOpen(true)}
          >
            <Download />
            Export
          </Button>
          <CacheChip
            meta={cacheMeta}
            refreshing={refreshing}
            progress={progress}
            poolSize={poolSize}
          />
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onRefresh}
            disabled={refreshing}
          >
            <RefreshCw className={refreshing ? "animate-spin" : undefined} />
            Refresh
          </Button>
        </div>
      </div>
      <ExportModal open={exportOpen} onOpenChange={setExportOpen} />
    </header>
  );
}

function CacheChip({
  meta,
  refreshing,
  progress,
  poolSize,
}: {
  meta: CardCacheMeta | null;
  refreshing: boolean;
  progress: { n: number; total: number } | null;
  poolSize: number;
}) {
  let label = `${poolSize} cards`;
  if (refreshing && progress) {
    label = `Refreshing ${progress.n}/${progress.total}`;
  } else if (refreshing) {
    label = "Refreshing…";
  } else if (meta) {
    label = `Cached ${formatCacheAge(meta.fetchedAt)} · ${meta.totalCount} cards`;
  }

  return (
    <Badge variant={refreshing || meta?.stale ? "outline" : "secondary"}>
      {label}
    </Badge>
  );
}

function formatCacheAge(iso: string): string {
  const t = Date.parse(iso);
  if (Number.isNaN(t)) return "unknown";
  const sec = Math.max(0, Math.round((Date.now() - t) / 1000));
  if (sec < 60) return "just now";
  const min = Math.round(sec / 60);
  if (min < 60) return `${min}m ago`;
  const hr = Math.round(min / 60);
  if (hr < 48) return `${hr}h ago`;
  return `${Math.round(hr / 24)}d ago`;
}
