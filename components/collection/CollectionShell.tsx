"use client";

import { useCallback, useEffect, useState } from "react";
import { CardPreview } from "@/components/builder/CardPreview";
import { EmptyState } from "@/components/builder/EmptyState";
import { CollectionBrowser } from "@/components/collection/CollectionBrowser";
import { CollectionHeader } from "@/components/collection/CollectionHeader";
import { CollectionStats } from "@/components/collection/CollectionStats";
import { useCardPool } from "@/hooks/useCardPool";
import {
  getCardPoolState,
  indexCards,
  loadCardPoolJoinable,
  markSessionBooted,
  peekCardPool,
  setBlocking,
  setPool,
  setReady,
} from "@/lib/cardPool";
import { useCollectionStore } from "@/store/collectionStore";
import { useWishlistStore } from "@/store/wishlistStore";
import type { Card } from "@/types/card";

export function CollectionShell() {
  const { cards, ready, blocking } = useCardPool();
  const persistLocked = useCollectionStore((s) => s.persistLocked);
  const [fatal, setFatal] = useState<unknown>(null);
  const [progress, setProgress] = useState<{ n: number; total: number } | null>(
    null,
  );
  const [preview, setPreview] = useState<Card | null>(null);
  const [toggles, setToggles] = useState({
    showVariants: false,
    showTokens: false,
  });

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const pool = getCardPoolState();
      if (pool.ready && pool.cards.length > 0) {
        const readyIndex = indexCards(pool.cards);
        useCollectionStore.getState().hydrateFromStorage(readyIndex);
        useWishlistStore.getState().hydrateFromStorage(readyIndex);
        return;
      }
      const cached = await peekCardPool();
      if (cancelled) return;
      if (cached) {
        setPool(cached.cards);
        const cachedIndex = indexCards(cached.cards);
        useCollectionStore.getState().hydrateFromStorage(cachedIndex);
        useWishlistStore.getState().hydrateFromStorage(cachedIndex);
        markSessionBooted();
        setReady(true);
        return;
      }
      setBlocking(true);
      setProgress(null);
      try {
        const fresh = await loadCardPoolJoinable({
          force: true,
          onProgress: (n, total) => {
            if (!cancelled) setProgress({ n, total });
          },
        });
        if (cancelled) return;
        setPool(fresh);
        const freshIndex = indexCards(fresh);
        useCollectionStore.getState().hydrateFromStorage(freshIndex);
        useWishlistStore.getState().hydrateFromStorage(freshIndex);
        markSessionBooted();
        setReady(true);
      } catch (e) {
        if (!cancelled) setFatal(e);
      } finally {
        if (!cancelled) {
          setBlocking(false);
          setProgress(null);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const onShowVariantsChange = useCallback(
    (showVariants: boolean, showTokens: boolean) => {
      setToggles((prev) =>
        prev.showVariants === showVariants && prev.showTokens === showTokens
          ? prev
          : { showVariants, showTokens },
      );
    },
    [],
  );

  const handleRetry = useCallback(async () => {
    setFatal(null);
    setBlocking(true);
    setProgress(null);
    try {
      const fresh = await loadCardPoolJoinable({
        force: true,
        onProgress: (n, total) => setProgress({ n, total }),
      });
      setPool(fresh);
      const retryIndex = indexCards(fresh);
      useCollectionStore.getState().hydrateFromStorage(retryIndex);
      useWishlistStore.getState().hydrateFromStorage(retryIndex);
      markSessionBooted();
      setReady(true);
    } catch (e) {
      setFatal(e);
    } finally {
      setBlocking(false);
      setProgress(null);
    }
  }, []);

  if (!ready) {
    return (
      <EmptyState
        error={fatal}
        blocking={blocking}
        progress={progress}
        onRetry={() => {
          void handleRetry();
        }}
      />
    );
  }

  return (
    <div className="flex min-h-screen flex-col">
      <div className="sticky top-0 z-20 bg-background">
        <CollectionHeader persistLocked={persistLocked} />
      </div>
      <main className="mx-auto grid w-full max-w-[1600px] flex-1 gap-4 p-4 md:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
        <CollectionBrowser
          cards={cards}
          onPreview={setPreview}
          onShowVariantsChange={onShowVariantsChange}
        />
        <CollectionStats
          pool={cards}
          showVariants={toggles.showVariants}
          showTokens={toggles.showTokens}
        />
      </main>
      <CardPreview
        card={preview}
        onOpenChange={(open) => {
          if (!open) setPreview(null);
        }}
      />
    </div>
  );
}
