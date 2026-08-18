"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { clearCardCache } from "@/lib/cardPool";

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const [clearing, setClearing] = useState(false);

  async function handleClear() {
    setClearing(true);
    try {
      await clearCardCache();
    } finally {
      window.location.reload();
    }
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 p-6 text-center">
      <h1 className="text-2xl font-semibold tracking-tight">
        Something went wrong
      </h1>
      <p className="max-w-md text-muted-foreground">
        {error.message || "An unexpected error occurred."}
      </p>
      <div className="flex flex-wrap items-center justify-center gap-2">
        <Button type="button" onClick={() => reset()}>
          Reload
        </Button>
        <Button
          type="button"
          variant="outline"
          onClick={() => {
            void handleClear();
          }}
          disabled={clearing}
        >
          Clear card cache
        </Button>
      </div>
    </div>
  );
}
