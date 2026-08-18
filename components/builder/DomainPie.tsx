import {
  DOMAINS,
  domainColor,
  normalizeDomain,
  primaryDomain,
} from "@/lib/domain";
import { RUNE_DECK_SIZE, type Deck } from "@/types/deck";
import type { Card } from "@/types/card";

export interface DomainCount {
  key: string;
  label: string;
  count: number;
}

const DOMAIN_ORDER: string[] = [...DOMAINS, "colorless"];

export function domainLabel(domain: string): string {
  const n = normalizeDomain(domain);
  if (!n || n === "colorless") return "Colorless";
  return n.charAt(0).toUpperCase() + n.slice(1);
}

function addDomain(map: Map<string, number>, card: Card, qty: number) {
  const key = normalizeDomain(primaryDomain(card)) || "colorless";
  map.set(key, (map.get(key) ?? 0) + qty);
}

function rowsFromMap(map: Map<string, number>): DomainCount[] {
  const rows: DomainCount[] = [];
  for (const key of DOMAIN_ORDER) {
    const count = map.get(key) ?? 0;
    if (count > 0) rows.push({ key, label: domainLabel(key), count });
  }
  for (const [key, count] of map) {
    if (count > 0 && !DOMAIN_ORDER.includes(key)) {
      rows.push({ key, label: domainLabel(key), count });
    }
  }
  return rows;
}

/** Main quantities + Chosen Champion (1), bucketed by primaryDomain. */
export function domainCounts(deck: Deck): DomainCount[] {
  const map = new Map<string, number>();
  for (const entry of deck.main) addDomain(map, entry.card, entry.quantity);
  if (deck.chosenChampion) addDomain(map, deck.chosenChampion, 1);
  return rowsFromMap(map);
}

export function runeDomainCounts(deck: Deck): DomainCount[] {
  const map = new Map<string, number>();
  for (const entry of deck.runes) addDomain(map, entry.card, entry.quantity);
  return rowsFromMap(map);
}

export function DomainPie({ deck }: { deck: Deck }) {
  const main = domainCounts(deck);
  const runes = runeDomainCounts(deck);
  const runeTotal = runes.reduce((n, r) => n + r.count, 0);
  const mainTotal = main.reduce((n, r) => n + r.count, 0);

  return (
    <div className="flex flex-col gap-3">
      <div>
        <h4 className="mb-1.5 text-xs font-medium text-muted-foreground">
          Domains
        </h4>
        {main.length === 0 ? (
          <p className="text-xs text-muted-foreground">
            Domain counts appear as you add Main cards.
          </p>
        ) : (
          <>
            <StackedPips rows={main} total={mainTotal} />
            <CountList rows={main} />
          </>
        )}
      </div>
      <div>
        <div className="mb-1.5 flex items-center justify-between text-xs">
          <h4 className="font-medium text-muted-foreground">Runes</h4>
          <span className="tabular-nums text-muted-foreground">
            {runeSplitLabel(runes)} · {runeTotal} / {RUNE_DECK_SIZE}
          </span>
        </div>
        <StackedPips
          rows={runes}
          total={RUNE_DECK_SIZE}
          empty={RUNE_DECK_SIZE - runeTotal}
        />
        {runes.length > 0 ? <CountList rows={runes} /> : null}
      </div>
    </div>
  );
}

function runeSplitLabel(rows: DomainCount[]): string {
  if (rows.length === 0) return "0";
  return rows.map((r) => r.count).join("/");
}

function StackedPips({
  rows,
  total,
  empty = 0,
}: {
  rows: DomainCount[];
  total: number;
  empty?: number;
}) {
  if (total <= 0) return null;
  return (
    <div
      className="flex h-2 overflow-hidden rounded-full bg-muted"
      aria-hidden
    >
      {rows.map((row) => (
        <div
          key={row.key}
          className="h-full min-w-0"
          style={{
            width: `${(row.count / total) * 100}%`,
            backgroundColor: domainColor(row.key),
          }}
          title={`${row.label} ${row.count}`}
        />
      ))}
      {empty > 0 ? (
        <div className="h-full bg-muted" style={{ width: `${(empty / total) * 100}%` }} />
      ) : null}
    </div>
  );
}

function CountList({ rows }: { rows: DomainCount[] }) {
  return (
    <ul className="mt-1.5 flex flex-col gap-1">
      {rows.map((row) => (
        <li key={row.key} className="flex items-center gap-2 text-xs">
          <span
            className="size-2 shrink-0 rounded-full"
            style={{ backgroundColor: domainColor(row.key) }}
            aria-hidden
          />
          <span>{row.label}</span>
          <span className="ml-auto tabular-nums">{row.count}</span>
        </li>
      ))}
    </ul>
  );
}
