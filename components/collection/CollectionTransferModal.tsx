"use client";

import { useMemo, useState } from "react";
import { Download, Upload } from "lucide-react";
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
import { getCardPoolState, indexCards } from "@/lib/cardPool";
import {
  collectionImportTemplate,
  collectionToJson,
  collectionToText,
  parseCollectionJson,
  parseCollectionText,
} from "@/lib/collection";
import { useCollectionStore } from "@/store/collectionStore";

type Format = "text" | "json";
type Mode = "export" | "import";

export function CollectionTransferModal({
  persistLocked,
}: {
  persistLocked: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [format, setFormat] = useState<Format>("text");
  const [mode, setMode] = useState<Mode>("export");
  const [draft, setDraft] = useState("");
  const [confirm, setConfirm] = useState<"merge" | "replace" | null>(null);
  const entries = useCollectionStore((s) => s.entries);
  const updatedAt = useCollectionStore((s) => s.updatedAt);
  const owned = useCollectionStore((s) => s.owned);
  const generation = useCollectionStore((s) => s.generation);
  void generation;

  const stored = useMemo(
    () => ({
      schemaVersion: 1 as const,
      updatedAt: updatedAt || new Date().toISOString(),
      owned,
    }),
    [owned, updatedAt],
  );
  const text = useMemo(
    () => collectionToText(entries, stored.updatedAt),
    [entries, stored.updatedAt],
  );
  const json = useMemo(() => collectionToJson(stored), [stored]);
  const exported = format === "json" ? json : text;

  function applyImport(action: "merge" | "replace") {
    const cardIndex = indexCards(getCardPoolState().cards);
    if (format === "json") {
      const parsed = parseCollectionJson(draft);
      if (!parsed.ok) {
        toast.error(
          parsed.reason === "unsupported"
            ? "Couldn't read collection (unsupported version)."
            : "Couldn't parse collection JSON.",
        );
        return;
      }
      if (action === "replace") {
        useCollectionStore.getState().replaceAll(parsed.value.owned);
        toast.success(
          `Replaced collection (${parsed.value.owned.length} printings).`,
        );
      } else {
        if (persistLocked) {
          toast.error("Couldn't read collection (unsupported version).");
          return;
        }
        useCollectionStore.getState().mergeIn(parsed.value.owned);
        toast.success(
          `Merged ${parsed.value.owned.length} printings, skipped 0 unknown, 0 ambiguous.`,
        );
      }
      return;
    }
    const result = parseCollectionText(draft, cardIndex);
    if (action === "replace") {
      useCollectionStore.getState().replaceAll(result.owned);
      toast.success(`Replaced collection (${result.owned.length} printings).`);
    } else {
      if (persistLocked) {
        toast.error("Couldn't read collection (unsupported version).");
        return;
      }
      useCollectionStore.getState().mergeIn(result.owned);
      toast.success(
        `Merged ${result.merged} printings, skipped ${result.unknown} unknown, ${result.ambiguous} ambiguous.`,
      );
    }
  }

  function downloadFile(body: string, filename: string, mime: string) {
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
  }

  function handleDownload() {
    const body = mode === "export" ? exported : draft;
    downloadFile(
      body,
      format === "json"
        ? "riftdweller-collection.json"
        : "riftdweller-collection.txt",
      format === "json"
        ? "application/json;charset=utf-8"
        : "text/plain;charset=utf-8",
    );
  }

  function handleDownloadTemplate() {
    const pool = getCardPoolState().cards;
    if (pool.length === 0) {
      toast.error("Card pool is not loaded yet.");
      return;
    }
    const file = collectionImportTemplate(pool, format);
    downloadFile(file.body, file.filename, file.mime);
    toast.success(`Downloaded ${file.filename}`);
  }

  return (
    <>
      <Button type="button" variant="outline" size="sm" onClick={() => setOpen(true)}>
        <Upload />
        Import / Export
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Collection transfer</DialogTitle>
            <DialogDescription>
              JSON is ids and quantities. Text is{" "}
              <code>qty name (SET #n)</code> per printing. Download a template
              of the full card pool, set quantities (leave <code>0</code> to
              skip), then Merge or Replace. Deck lists without{" "}
              <code>(SET #)</code> are skipped.
            </DialogDescription>
          </DialogHeader>
          <Tabs value={mode} onValueChange={(v) => setMode(v as Mode)}>
            <TabsList className="w-full">
              <TabsTrigger value="export">Export</TabsTrigger>
              <TabsTrigger value="import">Import</TabsTrigger>
            </TabsList>
          </Tabs>
          <Tabs value={format} onValueChange={(v) => setFormat(v as Format)}>
            <TabsList className="w-full">
              <TabsTrigger value="text">Text</TabsTrigger>
              <TabsTrigger value="json">JSON</TabsTrigger>
            </TabsList>
          </Tabs>
          <textarea
            className="min-h-48 w-full rounded-md border bg-background p-2 font-mono text-xs"
            value={mode === "export" ? exported : draft}
            readOnly={mode === "export"}
            onChange={(e) => setDraft(e.target.value)}
            spellCheck={false}
          />
          <DialogFooter className="flex-col gap-2 sm:flex-row">
            {mode === "export" ? (
              <>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    void navigator.clipboard.writeText(exported).then(
                      () => toast.success("Copied collection"),
                      () => toast.error("Couldn't copy"),
                    );
                  }}
                >
                  Copy
                </Button>
                <Button type="button" onClick={handleDownload}>
                  <Download />
                  Download
                </Button>
              </>
            ) : (
              <>
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleDownloadTemplate}
                >
                  <Download />
                  Download template
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  disabled={persistLocked}
                  onClick={() => setConfirm("merge")}
                >
                  Merge
                </Button>
                <Button type="button" onClick={() => setConfirm("replace")}>
                  Replace
                </Button>
              </>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <Dialog open={confirm != null} onOpenChange={() => setConfirm(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {confirm === "replace" ? "Replace collection?" : "Merge into collection?"}
            </DialogTitle>
            <DialogDescription>
              {confirm === "replace"
                ? persistLocked
                  ? "The current binder could not be read. Replace it with this file?"
                  : "Wipe the binder and load this file."
                : "Update listed printings and keep the rest."}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => setConfirm(null)}>
              Cancel
            </Button>
            <Button
              type="button"
              onClick={() => {
                if (confirm) applyImport(confirm);
                setConfirm(null);
                setOpen(false);
              }}
            >
              Confirm
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
