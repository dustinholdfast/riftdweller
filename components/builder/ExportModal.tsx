"use client";

import { useEffect, useMemo, useState } from "react";
import { Copy, Download, Printer } from "lucide-react";
import { toast } from "sonner";
import { DirtyReplaceDialog } from "@/components/builder/DirtyReplaceDialog";
import { ProxySheet } from "@/components/builder/ProxySheet";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { getCardPoolState, indexCards } from "@/lib/cardPool";
import { isHydratedDraftNonEmpty } from "@/lib/deck";
import { exportFilename, toJson, toText } from "@/lib/export";
import {
  applyLeftoverPick,
  formatImportCandidateLabel,
  parseDeckJson,
  parseDeckText,
  type ImportLeftover,
  type LeftoverReason,
} from "@/lib/import";
import {
  deckToSharePayload,
  encodeShareChecked,
  shareHref,
  type EncodeShareResult,
} from "@/lib/share";
import { capture, toastUndo, useDeckStore } from "@/store/deckStore";
import type { StoredDeck } from "@/types/deck";

type Tab = "text" | "json" | "import" | "share";

const LEFTOVER_REASON: Record<LeftoverReason, string> = {
  unknown: "Unknown card",
  ambiguous: "Multiple printings",
  "bad-line": "Couldn't parse",
  qty: "Quantity too high",
};

function looksLikeJson(text: string, filename?: string | null): boolean {
  if (filename && /\.json$/i.test(filename)) return true;
  const trimmed = text.trimStart();
  return trimmed.startsWith("{") || trimmed.startsWith("[");
}

function resolvedImportCount(stored: StoredDeck): number {
  const main = stored.main.reduce((n, e) => n + e.quantity, 0);
  const runes = stored.runes.reduce((n, e) => n + e.quantity, 0);
  return (
    (stored.legendId ? 1 : 0) +
    (stored.chosenChampionId ? 1 : 0) +
    main +
    runes +
    stored.battlefieldIds.length
  );
}

function parseImportSource(
  text: string,
  filename: string | null,
):
  | { kind: "empty" }
  | { kind: "json-error" }
  | { kind: "ok"; stored: StoredDeck; leftovers: ImportLeftover[] } {
  if (text.trim() === "") return { kind: "empty" };
  if (looksLikeJson(text, filename)) {
    const result = parseDeckJson(text);
    if (!result.ok) return { kind: "json-error" };
    return { kind: "ok", stored: result.stored, leftovers: [] };
  }
  const parsed = parseDeckText(text, indexCards(getCardPoolState().cards));
  return { kind: "ok", stored: parsed.stored, leftovers: parsed.leftovers };
}

const TAB_COPY: Record<Tab, { title: string; description: string }> = {
  text: {
    title: "Transfer deck",
    description: "Copy or download as a text list or JSON file.",
  },
  json: {
    title: "Transfer deck",
    description: "Copy or download as a text list or JSON file.",
  },
  import: {
    title: "Transfer deck",
    description:
      "Paste a Riftdweller text list (`3 Name`). Collection lines with `(SET #)` will not resolve.",
  },
  share: {
    title: "Transfer deck",
    description:
      "Anyone with the link can load this list in their browser. It is not saved to your Decks until you Save.",
  },
};

export function ExportModal({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const deck = useDeckStore((s) => s.deck);
  const [tab, setTab] = useState<Tab>("text");
  const [importText, setImportText] = useState("");
  const [sourceFilename, setSourceFilename] = useState<string | null>(null);
  const [draft, setDraft] = useState<{
    stored: StoredDeck;
    leftovers: ImportLeftover[];
  } | null>(null);
  const [jsonError, setJsonError] = useState(false);
  const [confirmReplace, setConfirmReplace] = useState(false);

  const text = useMemo(() => toText(deck), [deck]);
  const json = useMemo(() => toJson(deck), [deck]);
  const body = tab === "json" ? json : text;
  const filename = exportFilename(
    deck.name,
    tab === "json" ? "json" : "txt",
  );
  const shareResult = useMemo(
    (): EncodeShareResult => encodeShareChecked(deckToSharePayload(deck)),
    [deck],
  );
  const cardIndex = indexCards(getCardPoolState().cards);

  useEffect(() => {
    const parsed = parseImportSource(importText, sourceFilename);
    if (parsed.kind === "ok") {
      setDraft({ stored: parsed.stored, leftovers: parsed.leftovers });
      setJsonError(false);
      return;
    }
    setDraft(null);
    setJsonError(parsed.kind === "json-error");
  }, [importText, sourceFilename]);

  useEffect(() => {
    if (!open || tab !== "share") return;
    if (!shareResult.ok) {
      toast.error("Deck too large to share; use Export.");
      return;
    }
    if (shareResult.omittedNotes) {
      toast.message("Share link omitted notes.");
    }
  }, [open, tab, shareResult]);

  function resetImport() {
    setImportText("");
    setSourceFilename(null);
    setDraft(null);
    setJsonError(false);
    setConfirmReplace(false);
  }

  function handleOpenChange(next: boolean) {
    if (!next) {
      setTab("text");
      resetImport();
    }
    onOpenChange(next);
  }

  /** Wait for Radix RemoveScroll to drop body[data-scroll-locked] so pages are not clipped. */
  function printAfterScrollUnlock() {
    let frames = 0;
    function tick() {
      if (document.body.hasAttribute("data-scroll-locked") && frames < 45) {
        frames += 1;
        requestAnimationFrame(tick);
        return;
      }
      window.print();
    }
    requestAnimationFrame(tick);
  }

  function handlePrint() {
    handleOpenChange(false);
    printAfterScrollUnlock();
  }

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(body);
      toast.success(tab === "json" ? "Copied JSON" : "Copied text list");
    } catch {
      toast.error("Couldn't copy to clipboard");
    }
  }

  function handleDownload() {
    const mime =
      tab === "json"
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

  function handleFile(file: File) {
    void file.text().then((contents) => {
      setSourceFilename(file.name);
      setImportText(contents);
    });
  }

  function handleLeftoverPick(leftover: ImportLeftover, cardId: string) {
    if (!draft || cardId === "") return;
    setDraft({
      stored: applyLeftoverPick(draft.stored, leftover, cardId),
      leftovers: draft.leftovers.filter((row) => row !== leftover),
    });
  }

  function applyImport() {
    if (!draft) return;
    const n = resolvedImportCount(draft.stored);
    const unresolved = draft.leftovers.length;
    const index = indexCards(getCardPoolState().cards);
    capture("Imported list");
    useDeckStore.getState().applyStored(draft.stored, index);
    toastUndo("Imported list");
    if (unresolved > 0) {
      toast.message(`Imported ${n} rows, ${unresolved} unresolved.`);
    }
    setConfirmReplace(false);
    setTab("text");
    resetImport();
    onOpenChange(false);
  }

  function requestApply() {
    if (!draft || resolvedImportCount(draft.stored) === 0) return;
    if (isHydratedDraftNonEmpty(useDeckStore.getState().deck)) {
      setConfirmReplace(true);
      return;
    }
    applyImport();
  }

  async function handleCopyLink() {
    if (!shareResult.ok) return;
    try {
      await navigator.clipboard.writeText(shareHref(shareResult.encoded));
      toast.success("Copied share link");
    } catch {
      toast.error("Couldn't copy to clipboard");
    }
  }

  const copy = TAB_COPY[tab];
  const canApply = draft != null && resolvedImportCount(draft.stored) > 0;
  const shareHrefValue = shareResult.ok ? shareHref(shareResult.encoded) : "";

  return (
    <>
      <Dialog open={open} onOpenChange={handleOpenChange}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{copy.title}</DialogTitle>
            <DialogDescription>{copy.description}</DialogDescription>
          </DialogHeader>
          <Tabs
            value={tab}
            onValueChange={(value) => setTab(value as Tab)}
          >
            <TabsList className="w-full">
              <TabsTrigger value="text" className="px-1.5 text-xs sm:text-sm">
                Text export
              </TabsTrigger>
              <TabsTrigger value="json" className="px-1.5 text-xs sm:text-sm">
                JSON export
              </TabsTrigger>
              <TabsTrigger value="import" className="px-1.5 text-xs sm:text-sm">
                Import
              </TabsTrigger>
              <TabsTrigger value="share" className="px-1.5 text-xs sm:text-sm">
                Share
              </TabsTrigger>
            </TabsList>
          </Tabs>

          {tab === "text" || tab === "json" ? (
            <>
              <pre
                aria-label={tab === "json" ? "JSON export" : "Text export"}
                className="max-h-72 overflow-auto rounded-lg border bg-muted/50 p-3 font-mono text-xs whitespace-pre-wrap"
              >
                {body}
              </pre>
              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => void handleCopy()}
                >
                  <Copy />
                  Copy
                </Button>
                <Button type="button" onClick={handleDownload}>
                  <Download />
                  Download
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={handlePrint}
                >
                  <Printer />
                  Print / Proxies
                </Button>
              </DialogFooter>
            </>
          ) : null}

          {tab === "import" ? (
            <>
              <textarea
                aria-label="Deck list to import"
                className="min-h-40 w-full rounded-md border bg-background p-2 font-mono text-xs"
                value={importText}
                onChange={(e) => {
                  setSourceFilename(null);
                  setImportText(e.target.value);
                }}
                spellCheck={false}
                placeholder="3 Name"
              />
              <Input
                type="file"
                accept=".txt,.json,text/plain,application/json"
                aria-label="Import file"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleFile(file);
                  e.target.value = "";
                }}
              />
              {jsonError ? (
                <p className="text-sm text-destructive">
                  Couldn&apos;t parse deck JSON.
                </p>
              ) : null}
              {draft ? (
                <div className="grid gap-2">
                  <p className="text-sm">
                    Resolved {resolvedImportCount(draft.stored)} cards.{" "}
                    {draft.leftovers.length} lines need review.
                  </p>
                  {draft.leftovers.length > 0 ? (
                    <ul className="max-h-40 overflow-auto rounded-lg border p-2 text-xs">
                      {draft.leftovers.map((leftover, i) => (
                        <li
                          key={`${leftover.line}-${i}`}
                          className="grid gap-1 border-b py-2 last:border-b-0"
                        >
                          <div className="flex flex-wrap items-baseline justify-between gap-2">
                            <code className="whitespace-pre-wrap">
                              {leftover.line}
                            </code>
                            <span className="text-muted-foreground">
                              {LEFTOVER_REASON[leftover.reason]}
                            </span>
                          </div>
                          {leftover.reason === "ambiguous" &&
                          leftover.candidates &&
                          leftover.candidates.length > 0 ? (
                            <select
                              aria-label={`Pick printing for ${leftover.name ?? leftover.line}`}
                              className="h-8 w-full rounded-md border bg-background px-2"
                              defaultValue=""
                              onChange={(e) => {
                                handleLeftoverPick(leftover, e.target.value);
                              }}
                            >
                              <option value="" disabled>
                                Pick a printing…
                              </option>
                              {leftover.candidates.map((candidate) => (
                                <option key={candidate.id} value={candidate.id}>
                                  {formatImportCandidateLabel(
                                    leftover,
                                    candidate,
                                    cardIndex,
                                  )}
                                </option>
                              ))}
                            </select>
                          ) : null}
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </div>
              ) : null}
              <DialogFooter>
                <Button
                  type="button"
                  disabled={!canApply}
                  onClick={requestApply}
                >
                  Apply
                </Button>
              </DialogFooter>
            </>
          ) : null}

          {tab === "share" ? (
            <>
              {shareResult.ok ? (
                <Input
                  readOnly
                  aria-label="Share link"
                  value={shareHrefValue}
                />
              ) : (
                <p className="text-sm text-muted-foreground">
                  Deck too large to share; use Export.
                </p>
              )}
              <DialogFooter>
                <Button
                  type="button"
                  disabled={!shareResult.ok}
                  onClick={() => void handleCopyLink()}
                >
                  <Copy />
                  Copy link
                </Button>
              </DialogFooter>
            </>
          ) : null}
        </DialogContent>
      </Dialog>
      <DirtyReplaceDialog
        open={confirmReplace}
        onOpenChange={(next) => {
          if (!next) setConfirmReplace(false);
        }}
        title="Replace the current list?"
        description="You can Undo once from the toast."
        confirmLabel="Replace"
        onConfirm={applyImport}
      />
      <ProxySheet />
    </>
  );
}
