"use client";

import { SiteNav } from "@/components/SiteNav";
import { CollectionTransferModal } from "@/components/collection/CollectionTransferModal";

export function CollectionHeader({
  persistLocked,
}: {
  persistLocked: boolean;
}) {
  return (
    <header className="border-b bg-background/95 backdrop-blur">
      <div className="mx-auto flex w-full max-w-[1600px] flex-wrap items-center gap-2 px-4 py-2">
        <SiteNav />
        <div className="ml-auto">
          <CollectionTransferModal persistLocked={persistLocked} />
        </div>
      </div>
      {persistLocked ? (
        <p className="mx-auto w-full max-w-[1600px] px-4 pb-2 text-xs text-amber-500">
          Couldn&apos;t read collection (unsupported version). Import → Replace a
          v1 file to recover.
        </p>
      ) : null}
    </header>
  );
}
