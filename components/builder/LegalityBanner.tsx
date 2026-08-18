"use client";

import { useMemo } from "react";
import { AlertCircle, AlertTriangle, CheckCircle2 } from "lucide-react";
import {
  issueToBrowserCommand,
  type BrowserCommand,
} from "@/lib/browserCommand";
import { ownedShortIssues } from "@/lib/collection";
import { cn } from "@/lib/utils";
import { bannerState, validateDeck } from "@/lib/validation";
import { useCollectionStore } from "@/store/collectionStore";
import { useDeckStore } from "@/store/deckStore";

const BANNER = {
  legal: {
    label: "Legal",
    Icon: CheckCircle2,
    className:
      "border-emerald-500/45 bg-emerald-500/10 text-emerald-950 dark:text-emerald-100",
  },
  warning: {
    label: "Needs attention",
    Icon: AlertTriangle,
    className:
      "border-amber-500/45 bg-amber-500/10 text-amber-950 dark:text-amber-100",
  },
  illegal: {
    label: "Illegal",
    Icon: AlertCircle,
    className: "border-red-500/45 bg-red-500/10 text-red-950 dark:text-red-100",
  },
} as const;

export function LegalityBanner({
  className,
  onIssueActivate,
}: {
  className?: string;
  onIssueActivate?: (cmd: BrowserCommand) => void;
}) {
  const deck = useDeckStore((s) => s.deck);
  const isTracking = useCollectionStore((s) => s.isTracking);
  const generation = useCollectionStore((s) => s.generation);
  const collIndex = useCollectionStore((s) => s.index);
  void generation;
  const result = useMemo(() => {
    const legal = validateDeck(deck);
    const extra = ownedShortIssues(deck, collIndex, isTracking);
    return { ...legal, issues: [...legal.issues, ...extra] };
  }, [deck, collIndex, isTracking]);
  const state = bannerState(result);
  const { label, Icon, className: tone } = BANNER[state];

  return (
    <div
      role="status"
      aria-live="polite"
      data-state={state}
      className={cn("border-b px-4 py-1.5", tone, className)}
    >
      <div className="mx-auto flex w-full max-w-[1600px] flex-col gap-1">
        <div className="flex items-center gap-2 text-sm font-medium">
          <Icon className="size-3.5 shrink-0" aria-hidden />
          {label}
          {result.issues.length > 0 ? (
            <span className="text-xs font-normal opacity-80">
              {result.issues.length}{" "}
              {result.issues.length === 1 ? "issue" : "issues"}
            </span>
          ) : null}
        </div>
        {result.issues.length > 0 ? (
          <ul className="max-h-16 list-disc overflow-y-auto pl-5 text-xs leading-5">
            {result.issues.map((issue, i) => (
              <li key={`${issue.code}-${issue.message}-${i}`}>
                <button
                  type="button"
                  className="text-left underline-offset-2 hover:underline"
                  onClick={() => {
                    const cmd = issueToBrowserCommand(issue);
                    if (cmd) onIssueActivate?.(cmd);
                  }}
                >
                  {issue.message}
                </button>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </div>
  );
}
