"use client";

import { isHydrationStub } from "@/lib/card";
import { domainMix, setCompletion, visibilityCards } from "@/lib/collection";
import { domainColor } from "@/lib/domain";
import { useCollectionStore } from "@/store/collectionStore";
import type { Card } from "@/types/card";

export function CollectionStats({
  pool,
  showVariants,
  showTokens,
}: {
  pool: Card[];
  showVariants: boolean;
  showTokens: boolean;
}) {
  const entries = useCollectionStore((s) => s.entries);
  const index = useCollectionStore((s) => s.index);
  const generation = useCollectionStore((s) => s.generation);
  const decrement = useCollectionStore((s) => s.decrement);
  void generation;

  const visible = visibilityCards(pool, { showVariants, showTokens });
  const sets = setCompletion(entries, visible);
  const domains = domainMix(entries);
  const domainTotal = domains.reduce((sum, row) => sum + row.count, 0);
  const orphans = entries.filter((e) => isHydrationStub(e.card));

  return (
    <aside className="flex flex-col gap-4 rounded-xl border bg-card p-3">
      <h2 className="text-sm font-medium">Binder</h2>
      <dl className="grid grid-cols-2 gap-2 text-sm">
        <div>
          <dt className="text-xs text-muted-foreground">Printings</dt>
          <dd className="tabular-nums">{index.byId.size}</dd>
        </div>
        <div>
          <dt className="text-xs text-muted-foreground">Names</dt>
          <dd className="tabular-nums">{index.byName.size}</dd>
        </div>
      </dl>
      {index.byId.size === 0 ? (
        <p className="text-xs text-muted-foreground">
          Set quantities to start tracking. The builder will warn when a list
          needs more copies than you own — only for names you have counted, plus
          a summary of the rest.
        </p>
      ) : null}
      <div>
        <h3 className="mb-1.5 text-xs font-medium text-muted-foreground">
          Set completion
        </h3>
        {sets.length === 0 ? (
          <p className="text-xs text-muted-foreground">No sets in view.</p>
        ) : (
          <ul className="flex flex-col gap-1.5">
            {sets.map((row) => (
              <li key={row.setId} className="flex items-center gap-2 text-sm">
                <span className="w-10 shrink-0">{row.setId}</span>
                <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full bg-rift-gold"
                    style={{
                      width: `${row.total === 0 ? 0 : (100 * row.owned) / row.total}%`,
                    }}
                  />
                </div>
                <span className="w-16 text-right tabular-nums">
                  {row.owned} / {row.total}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
      <div>
        <h3 className="mb-1.5 text-xs font-medium text-muted-foreground">
          Domains
        </h3>
        {domains.length === 0 ? (
          <p className="text-xs text-muted-foreground">No owned cards yet.</p>
        ) : (
          <ul className="flex flex-col gap-1.5">
            {domains.map((row) => (
              <li key={row.key} className="flex items-center gap-2 text-sm">
                <span className="w-16 shrink-0">{row.label}</span>
                <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full"
                    style={{
                      width: `${
                        domainTotal === 0 ? 0 : (100 * row.count) / domainTotal
                      }%`,
                      backgroundColor: domainColor(row.key),
                    }}
                  />
                </div>
                <span className="w-16 text-right tabular-nums">{row.count}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
      {orphans.length > 0 ? (
        <div>
          <h3 className="mb-1.5 text-xs font-medium text-muted-foreground">
            Missing from pool
          </h3>
          <ul className="flex flex-col gap-1 text-xs">
            {orphans.map((entry) => (
              <li key={entry.card.id} className="flex items-center justify-between">
                <span className="font-mono">
                  {entry.card.id} × {entry.quantity}
                </span>
                <button
                  type="button"
                  className="text-muted-foreground underline"
                  onClick={() => decrement(entry.card.id)}
                >
                  Remove
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </aside>
  );
}
