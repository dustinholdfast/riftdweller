import { cn } from "@/lib/utils";
import type { Deck } from "@/types/deck";
import type { Card } from "@/types/card";

export const ENERGY_BUCKETS = [
  "0",
  "1",
  "2",
  "3",
  "4",
  "5",
  "6",
  "7+",
  "X",
] as const;

export type EnergyBucketKey = (typeof ENERGY_BUCKETS)[number];

export interface EnergyBucket {
  key: EnergyBucketKey;
  main: number;
  champion: number;
}

export function energyBucketFor(card: Card): EnergyBucketKey {
  const energy = card.stats?.energy;
  if (energy == null) return "X";
  if (energy >= 7) return "7+";
  if (energy < 0) return "0";
  return String(energy) as EnergyBucketKey;
}

/** Histogram of Main (by qty) + Chosen Champion. null energy → X, not 0. */
export function energyCurve(deck: Deck): EnergyBucket[] {
  const buckets = new Map<EnergyBucketKey, EnergyBucket>(
    ENERGY_BUCKETS.map((key) => [key, { key, main: 0, champion: 0 }]),
  );
  for (const entry of deck.main) {
    const row = buckets.get(energyBucketFor(entry.card))!;
    row.main += entry.quantity;
  }
  if (deck.chosenChampion) {
    const row = buckets.get(energyBucketFor(deck.chosenChampion))!;
    row.champion += 1;
  }
  return ENERGY_BUCKETS.map((key) => buckets.get(key)!);
}

export function EnergyCurve({ deck }: { deck: Deck }) {
  const buckets = energyCurve(deck);
  const max = Math.max(
    1,
    ...buckets.map((b) => b.main + b.champion),
  );

  return (
    <div>
      <h4 className="mb-1.5 text-xs font-medium text-muted-foreground">
        Energy
      </h4>
      <div className="flex h-28 items-end gap-1">
        {buckets.map((bucket) => {
          const total = bucket.main + bucket.champion;
          return (
            <div
              key={bucket.key}
              className="flex min-w-0 flex-1 flex-col items-center gap-1"
            >
              <span className="text-[10px] tabular-nums text-muted-foreground">
                {total || ""}
              </span>
              <div className="flex h-20 w-full flex-col-reverse">
                <div
                  className="w-full rounded-sm bg-slate-400/80"
                  style={{ height: `${(bucket.main / max) * 100}%` }}
                  title={`Main ${bucket.key}: ${bucket.main}`}
                />
                {bucket.champion > 0 ? (
                  <div
                    className="w-full rounded-sm bg-violet-500"
                    style={{
                      height: `${(bucket.champion / max) * 100}%`,
                      backgroundImage:
                        "repeating-linear-gradient(45deg, transparent, transparent 2px, rgb(255 255 255 / 0.35) 2px, rgb(255 255 255 / 0.35) 4px)",
                    }}
                    title={`Chosen Champion ${bucket.key}`}
                  />
                ) : null}
              </div>
              <span
                className={cn(
                  "text-[10px] tabular-nums text-muted-foreground",
                  bucket.champion > 0 && "text-violet-400",
                )}
              >
                {bucket.key}
              </span>
            </div>
          );
        })}
      </div>
      <p className="mt-1.5 text-[11px] text-muted-foreground">
        Hatched / violet = Chosen Champion. X = no energy.
      </p>
    </div>
  );
}
