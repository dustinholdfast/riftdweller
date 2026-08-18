"use client";

import { Button } from "@/components/ui/button";

export function EmptyState({
  error,
  blocking,
  progress,
  onRetry,
}: {
  error: unknown;
  blocking: boolean;
  progress: { n: number; total: number } | null;
  onRetry: () => void;
}) {
  const message =
    error instanceof Error ? error.message : error ? String(error) : null;

  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 p-6 text-center">
      <h1 className="text-2xl font-semibold tracking-tight">Riftdweller</h1>
      {message ? (
        <>
          <p className="max-w-md text-muted-foreground">
            Couldn&apos;t load the card pool. The first visit needs a network
            connection. {message}
          </p>
          <Button type="button" onClick={onRetry}>
            Retry
          </Button>
        </>
      ) : (
        <>
          <p className="text-muted-foreground" aria-live="polite">
            {loadingCopy(blocking, progress)}
          </p>
          {progress && progress.total > 0 ? (
            <div
              className="h-1.5 w-full max-w-sm overflow-hidden rounded-full bg-muted"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={progress.total}
              aria-valuenow={progress.n}
            >
              <div
                className="h-full bg-primary transition-[width]"
                style={{
                  width: `${Math.min(100, (progress.n / progress.total) * 100)}%`,
                }}
              />
            </div>
          ) : null}
          <LoadingSkeleton />
        </>
      )}
    </div>
  );
}

export function loadingCopy(
  blocking: boolean,
  progress: { n: number; total: number } | null,
): string {
  if (progress) return `Fetching ${progress.n}/${progress.total}`;
  if (blocking) return "Fetching the card pool…";
  return "Loading…";
}

function LoadingSkeleton() {
  return (
    <div
      className="mx-auto grid w-full max-w-3xl grid-cols-2 gap-3 sm:grid-cols-3"
      aria-hidden
    >
      {Array.from({ length: 6 }, (_, i) => (
        <div key={i} className="overflow-hidden rounded-lg border bg-card">
          <div className="aspect-[5/7] animate-pulse bg-muted" />
          <div className="space-y-2 p-2">
            <div className="h-3 w-3/4 animate-pulse rounded bg-muted" />
            <div className="h-2 w-1/2 animate-pulse rounded bg-muted" />
          </div>
        </div>
      ))}
    </div>
  );
}
