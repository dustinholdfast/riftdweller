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
  collectionToJson,
  collectionToText,
  parseCollectionJson,
  parseCollectionText,
} from "@/lib/collection";
import type {
  CollectionSpreadsheetFormat,
  CollectionSpreadsheetResult,
} from "@/lib/collectionSpreadsheet";
import { useCollectionStore } from "@/store/collectionStore";

type Format = "text" | "json" | CollectionSpreadsheetFormat;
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
  const [spreadsheetDraft, setSpreadsheetDraft] = useState<
    (CollectionSpreadsheetResult & { filename: string }) | null
  >(null);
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
    if (format === "csv" || format === "xls") {
      if (!spreadsheetDraft) {
        toast.error("Choose a CSV or XLS file first.");
        return;
      }
      const result = spreadsheetDraft;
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
      return;
    }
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

  function downloadFile(body: BlobPart, filename: string, mime: string) {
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

  async function handleDownloadTemplate() {
    const pool = getCardPoolState().cards;
    if (pool.length === 0) {
      toast.error("Card pool is not loaded yet.");
      return;
    }
    const templateFormat = format === "xls" ? "xls" : "csv";
    const { collectionImportTemplate } = await import(
      "@/lib/collectionSpreadsheet"
    );
    const file = collectionImportTemplate(pool, templateFormat);
    downloadFile(file.body, file.filename, file.mime);
    toast.success(`Downloaded ${file.filename}`);
  }

  async function handleSpreadsheetFile(file: File | undefined) {
    setSpreadsheetDraft(null);
    if (!file) return;
    const extension = file.name.split(".").pop()?.toLowerCase();
    if (extension !== "csv" && extension !== "xls") {
      toast.error("Choose a .csv or .xls file.");
      return;
    }
    setFormat(extension);
    const cardIndex = indexCards(getCardPoolState().cards);
    const { parseCollectionSpreadsheet } = await import(
      "@/lib/collectionSpreadsheet"
    );
    const result = parseCollectionSpreadsheet(await file.arrayBuffer(), cardIndex);
    if (!result.ok) {
      toast.error("Couldn't parse collection spreadsheet.");
      return;
    }
    setSpreadsheetDraft({ ...result, filename: file.name });
  }

  function changeMode(value: string) {
    const next = value as Mode;
    setMode(next);
    if (next === "import" && (format === "text" || format === "json")) {
      setFormat("csv");
    } else if (next === "export" && (format === "csv" || format === "xls")) {
      setFormat("text");
    }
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
              Export as JSON or text. For import, download a CSV or Excel
              template of the full card pool, set quantities (leave{" "}
              <code>0</code> to skip), then upload it and Merge or Replace.
              Legacy pasted text and JSON remain supported.
            </DialogDescription>
          </DialogHeader>
          <Tabs value={mode} onValueChange={changeMode}>
            <TabsList className="w-full">
              <TabsTrigger value="export">Export</TabsTrigger>
              <TabsTrigger value="import">Import</TabsTrigger>
            </TabsList>
          </Tabs>
          <Tabs value={format} onValueChange={(v) => setFormat(v as Format)}>
            <TabsList className="w-full">
              {mode === "export" ? (
                <>
                  <TabsTrigger value="text">Text</TabsTrigger>
                  <TabsTrigger value="json">JSON</TabsTrigger>
                </>
              ) : (
                <>
                  <TabsTrigger value="csv">CSV</TabsTrigger>
                  <TabsTrigger value="xls">Excel (.xls)</TabsTrigger>
                  <TabsTrigger value="text">Text</TabsTrigger>
                  <TabsTrigger value="json">JSON</TabsTrigger>
                </>
              )}
            </TabsList>
          </Tabs>
          {mode === "import" && (format === "csv" || format === "xls") ? (
            <div className="space-y-3 rounded-md border p-4">
              <input
                key={format}
                type="file"
                aria-label="Import collection spreadsheet"
                accept=".csv,.xls,text/csv,application/vnd.ms-excel"
                onChange={(event) => {
                  void handleSpreadsheetFile(event.target.files?.[0]);
                }}
                className="block w-full text-sm"
              />
              {spreadsheetDraft ? (
                <p className="text-sm text-muted-foreground">
                  <strong>{spreadsheetDraft.filename}</strong>: {spreadsheetDraft.merged}{" "}
                  printings ready; {spreadsheetDraft.unknown} unknown and{" "}
                  {spreadsheetDraft.ambiguous} ambiguous rows will be skipped.
                </p>
              ) : (
                <p className="text-sm text-muted-foreground">
                  Upload a <code>.csv</code> or legacy Excel <code>.xls</code> file.
                  The first worksheet is imported.
                </p>
              )}
            </div>
          ) : (
            <textarea
              className="min-h-48 w-full rounded-md border bg-background p-2 font-mono text-xs"
              value={mode === "export" ? exported : draft}
              readOnly={mode === "export"}
              onChange={(e) => setDraft(e.target.value)}
              spellCheck={false}
            />
          )}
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
                  onClick={() => void handleDownloadTemplate()}
                >
                  <Download />
                  Download {format === "xls" ? "XLS" : "CSV"} template
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  disabled={
                    persistLocked ||
                    ((format === "csv" || format === "xls") && !spreadsheetDraft)
                  }
                  onClick={() => setConfirm("merge")}
                >
                  Merge
                </Button>
                <Button
                  type="button"
                  disabled={
                    (format === "csv" || format === "xls") && !spreadsheetDraft
                  }
                  onClick={() => setConfirm("replace")}
                >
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
