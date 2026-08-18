"use client";

import { useMemo, useState } from "react";
import { Copy, Download } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { exportFilename, toJson, toText } from "@/lib/export";
import { useDeckStore } from "@/store/deckStore";

type Format = "text" | "json";

export function ExportModal({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const deck = useDeckStore((s) => s.deck);
  const [format, setFormat] = useState<Format>("text");

  const text = useMemo(() => toText(deck), [deck]);
  const json = useMemo(() => toJson(deck), [deck]);
  const body = format === "json" ? json : text;
  const filename = exportFilename(
    deck.name,
    format === "json" ? "json" : "txt",
  );

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(body);
      toast.success(format === "json" ? "Copied JSON" : "Copied text list");
    } catch {
      toast.error("Couldn't copy to clipboard");
    }
  }

  function handleDownload() {
    const mime =
      format === "json"
        ? "application/json;charset=utf-8"
        : "text/plain;charset=utf-8";
    const blob = new Blob([body], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.rel = "noopener";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    toast.success(`Downloaded ${filename}`);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Export deck</DialogTitle>
          <DialogDescription>
            Copy or download as a text list or JSON file.
          </DialogDescription>
        </DialogHeader>
        <Tabs
          value={format}
          onValueChange={(value) => setFormat(value as Format)}
        >
          <TabsList className="w-full">
            <TabsTrigger value="text">Text</TabsTrigger>
            <TabsTrigger value="json">JSON</TabsTrigger>
          </TabsList>
        </Tabs>
        <pre
          aria-label={format === "json" ? "JSON export" : "Text export"}
          className="max-h-72 overflow-auto rounded-lg border bg-muted/50 p-3 font-mono text-xs whitespace-pre-wrap"
        >
          {body}
        </pre>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => void handleCopy()}>
            <Copy />
            Copy
          </Button>
          <Button type="button" onClick={handleDownload}>
            <Download />
            Download
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
