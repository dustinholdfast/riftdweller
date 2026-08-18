"use client";

import { useMemo, useRef, useState } from "react";
import { Check, ChevronDown } from "lucide-react";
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { getCardPoolState, indexCards } from "@/lib/cardPool";
import { useDeckStore } from "@/store/deckStore";

type ReplaceAction = { kind: "new" } | { kind: "load"; id: string };

export function DeckSwitcher() {
  const saved = useDeckStore((s) => s.saved);
  const activeSavedId = useDeckStore((s) => s.activeSavedId);
  const dirty = useDeckStore((s) => s.dirty);
  const deckName = useDeckStore((s) => s.deck.name);
  const newDeck = useDeckStore((s) => s.newDeck);
  const loadDeck = useDeckStore((s) => s.loadDeck);
  const saveDeck = useDeckStore((s) => s.saveDeck);
  const saveDeckAs = useDeckStore((s) => s.saveDeckAs);
  const deleteSaved = useDeckStore((s) => s.deleteSaved);

  const [saveAsOpen, setSaveAsOpen] = useState(false);
  const [saveAsName, setSaveAsName] = useState("");
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [pendingReplace, setPendingReplace] = useState<ReplaceAction | null>(
    null,
  );
  const skipMenuRestore = useRef(false);

  const listed = useMemo(
    () =>
      [...saved].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
    [saved],
  );
  const activeSaved = saved.find((d) => d.id === activeSavedId) ?? null;
  const pendingLoadName =
    pendingReplace?.kind === "load"
      ? saved.find((d) => d.id === pendingReplace.id)?.name.trim() || "this deck"
      : null;

  function applyReplace(action: ReplaceAction) {
    if (action.kind === "new") {
      newDeck();
      return;
    }
    const stored = saved.find((d) => d.id === action.id);
    loadDeck(action.id, indexCards(getCardPoolState().cards));
    toast.success(`Loaded ${stored?.name.trim() || "deck"}`);
  }

  function requestReplace(action: ReplaceAction) {
    if (action.kind === "load" && action.id === activeSavedId && !dirty) {
      return;
    }
    if (dirty) {
      skipMenuRestore.current = true;
      setPendingReplace(action);
      return;
    }
    applyReplace(action);
  }

  function handleNew() {
    requestReplace({ kind: "new" });
  }

  function handleLoad(id: string) {
    requestReplace({ kind: "load", id });
  }

  function handleSave() {
    saveDeck();
    const name = useDeckStore.getState().deck.name.trim() || "Untitled Deck";
    toast.success(`Saved ${name}`);
  }

  function openSaveAs() {
    skipMenuRestore.current = true;
    setSaveAsName(deckName);
    setSaveAsOpen(true);
  }

  function confirmSaveAs() {
    const name = saveAsName.trim() || "Untitled Deck";
    saveDeckAs(name);
    setSaveAsOpen(false);
    toast.success(`Saved as ${name}`);
  }

  function confirmDelete() {
    if (!activeSavedId) return;
    const name = activeSaved?.name.trim() || "deck";
    deleteSaved(activeSavedId);
    setDeleteOpen(false);
    toast.success(`Deleted ${name}`, {
      description: "Current list kept as a draft.",
    });
  }

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {dirty ? (
        <span
          className="flex items-center gap-1 text-xs text-amber-500"
          title="Unsaved changes"
        >
          <span className="size-1.5 rounded-full bg-amber-500" aria-hidden />
          Unsaved
        </span>
      ) : null}

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button type="button" variant="outline" size="sm">
            Decks
            {listed.length > 0 ? (
              <span className="tabular-nums text-muted-foreground">
                {listed.length}
              </span>
            ) : null}
            <ChevronDown />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          className="min-w-56"
          align="start"
          onCloseAutoFocus={(e) => {
            if (skipMenuRestore.current) {
              e.preventDefault();
              skipMenuRestore.current = false;
            }
          }}
        >
          <DropdownMenuItem onSelect={handleNew}>New</DropdownMenuItem>
          <DropdownMenuItem onSelect={handleSave}>Save</DropdownMenuItem>
          <DropdownMenuItem onSelect={openSaveAs}>Save As…</DropdownMenuItem>
          <DropdownMenuItem
            onSelect={() => {
              skipMenuRestore.current = true;
              setDeleteOpen(true);
            }}
            disabled={!activeSavedId}
          >
            Delete
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuLabel>Saved decks</DropdownMenuLabel>
          {listed.length === 0 ? (
            <DropdownMenuItem disabled>No saved decks</DropdownMenuItem>
          ) : (
            listed.map((deck) => (
              <DropdownMenuItem
                key={deck.id}
                onSelect={() => handleLoad(deck.id)}
              >
                {deck.id === activeSavedId ? (
                  <Check />
                ) : (
                  <span className="size-4 shrink-0" aria-hidden />
                )}
                <span className="min-w-0 truncate">
                  {deck.name || "Untitled Deck"}
                </span>
              </DropdownMenuItem>
            ))
          )}
        </DropdownMenuContent>
      </DropdownMenu>

      <Dialog open={saveAsOpen} onOpenChange={setSaveAsOpen}>
        <DialogContent>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              confirmSaveAs();
            }}
          >
            <DialogHeader>
              <DialogTitle>Save deck as</DialogTitle>
              <DialogDescription>
                Creates a new saved copy with a new id.
              </DialogDescription>
            </DialogHeader>
            <div className="grid gap-2 py-2">
              <Label htmlFor="save-as-name">Name</Label>
              <Input
                id="save-as-name"
                value={saveAsName}
                onChange={(e) => setSaveAsName(e.target.value)}
                placeholder="Untitled Deck"
                autoFocus
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setSaveAsOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit">Save</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog
        open={pendingReplace != null}
        onOpenChange={(open) => {
          if (!open) setPendingReplace(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Discard unsaved changes?</DialogTitle>
            <DialogDescription>
              {pendingReplace?.kind === "load"
                ? `Loading ${pendingLoadName} replaces the current draft.`
                : "Starting a new deck replaces the current draft."}{" "}
              This cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setPendingReplace(null)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={() => {
                if (!pendingReplace) return;
                const action = pendingReplace;
                setPendingReplace(null);
                applyReplace(action);
              }}
            >
              Discard
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete saved deck?</DialogTitle>
            <DialogDescription>
              Removes{" "}
              <span className="font-medium text-foreground">
                {activeSaved?.name.trim() || "this deck"}
              </span>{" "}
              from saved decks. The current list stays as an unsaved draft.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setDeleteOpen(false)}
            >
              Cancel
            </Button>
            <Button type="button" variant="destructive" onClick={confirmDelete}>
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
