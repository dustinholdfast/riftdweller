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
            Couldn&apos;t load the card pool. {message}
          </p>
          <Button type="button" onClick={onRetry}>
            Retry
          </Button>
        </>
      ) : (
        <>
          <p className="text-muted-foreground">
            {blocking ? "Fetching the card pool…" : "Loading…"}
          </p>
          {progress ? (
            <p className="text-sm text-muted-foreground">
              {progress.n} / {progress.total}
            </p>
          ) : null}
        </>
      )}
    </div>
  );
}
