import { readFileSync } from "node:fs";
import { join } from "node:path";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CardBrowser } from "@/components/builder/CardBrowser";
import { CardTile } from "@/components/builder/CardTile";
import { QuickAddBar } from "@/components/builder/QuickAddBar";
import { jinxRebel, siphonPower } from "./fixtures/cards";

vi.mock("@/lib/api", () => ({
  getFilters: vi.fn().mockResolvedValue({
    sets: [],
    factions: [],
    rarities: [],
    types: [],
  }),
}));

afterEach(() => {
  cleanup();
});

function stubBox(width: number, height: number) {
  const prevH = Object.getOwnPropertyDescriptor(
    HTMLElement.prototype,
    "offsetHeight",
  );
  const prevW = Object.getOwnPropertyDescriptor(
    HTMLElement.prototype,
    "offsetWidth",
  );
  Object.defineProperty(HTMLElement.prototype, "offsetHeight", {
    configurable: true,
    get() {
      return height;
    },
  });
  Object.defineProperty(HTMLElement.prototype, "offsetWidth", {
    configurable: true,
    get() {
      return width;
    },
  });
  return () => {
    if (prevH) Object.defineProperty(HTMLElement.prototype, "offsetHeight", prevH);
    else delete (HTMLElement.prototype as { offsetHeight?: unknown }).offsetHeight;
    if (prevW) Object.defineProperty(HTMLElement.prototype, "offsetWidth", prevW);
    else delete (HTMLElement.prototype as { offsetWidth?: unknown }).offsetWidth;
  };
}

describe("QuickAddBar", () => {
  it("disables Add until a card is focused", () => {
    const onAdd = vi.fn();
    render(<QuickAddBar card={null} onAdd={onAdd} />);
    expect(screen.getByRole("region", { name: "Quick add" })).toBeInTheDocument();
    expect(screen.getByText("Select a card")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Add card" })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Add card" }));
    expect(onAdd).not.toHaveBeenCalled();
  });

  it("adds the focused tile and forwards shift", () => {
    const onAdd = vi.fn();
    render(<QuickAddBar card={jinxRebel} onAdd={onAdd} />);
    expect(screen.getByText("Jinx, Rebel")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Add Jinx, Rebel" }));
    expect(onAdd).toHaveBeenCalledWith(jinxRebel, false);
    fireEvent.click(screen.getByRole("button", { name: "Add Jinx, Rebel" }), {
      shiftKey: true,
    });
    expect(onAdd).toHaveBeenLastCalledWith(jinxRebel, true);
  });
});

describe("CardTile select-without-add", () => {
  it("tap selects and does not add", () => {
    const onAdd = vi.fn();
    const onSelect = vi.fn();
    render(
      <CardTile
        card={jinxRebel}
        onSelect={onSelect}
        onPreview={() => {}}
        selected
      />,
    );
    const tile = screen.getByRole("button", { name: "Select Jinx, Rebel" });
    expect(tile).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(tile);
    expect(onSelect).toHaveBeenCalledWith(jinxRebel);
    expect(onAdd).not.toHaveBeenCalled();
  });
});

describe("CardBrowser mobile quick-add", () => {
  it("keeps desktop tap-to-add and hides the bar", () => {
    const onAdd = vi.fn();
    const restore = stubBox(400, 800);
    try {
      render(
        <CardBrowser
          cards={[jinxRebel]}
          onAdd={onAdd}
          onPreview={() => {}}
          onSetChampion={() => {}}
        />,
      );
      expect(screen.queryByRole("region", { name: "Quick add" })).toBeNull();
      fireEvent.click(screen.getByRole("button", { name: "Add Jinx, Rebel" }));
      expect(onAdd).toHaveBeenCalledWith(jinxRebel, false);
    } finally {
      restore();
    }
  });

  it("tap-to-select then Add uses the same onAdd path", () => {
    const onAdd = vi.fn();
    const onPreview = vi.fn();
    const restore = stubBox(400, 800);
    try {
      render(
        <CardBrowser
          cards={[jinxRebel, siphonPower]}
          onAdd={onAdd}
          onPreview={onPreview}
          onSetChampion={() => {}}
          showQuickAdd
        />,
      );
      expect(screen.getByRole("region", { name: "Quick add" })).toBeInTheDocument();
      fireEvent.click(screen.getByRole("button", { name: "Select Jinx, Rebel" }));
      expect(onAdd).not.toHaveBeenCalled();
      fireEvent.click(screen.getByRole("button", { name: "Add Jinx, Rebel" }));
      expect(onAdd).toHaveBeenCalledTimes(1);
      expect(onAdd).toHaveBeenCalledWith(jinxRebel, false);

      fireEvent.click(screen.getByRole("button", { name: "Preview Siphon Power" }));
      expect(onPreview).toHaveBeenCalledWith(siphonPower);
      fireEvent.click(screen.getByRole("button", { name: "Add Siphon Power" }), {
        shiftKey: true,
      });
      expect(onAdd).toHaveBeenLastCalledWith(siphonPower, true);
    } finally {
      restore();
    }
  });
});

describe("BuilderShell mobile tabs stay", () => {
  it("gates the bar on !mdUp and keeps Browse / Deck / Stats", () => {
    const src = readFileSync(
      join(process.cwd(), "components/builder/BuilderShell.tsx"),
      "utf8",
    );
    expect(src).toMatch(/showQuickAdd=\{!mdUp\}/);
    expect(src).toMatch(/<TabsTrigger value="browse">Browse<\/TabsTrigger>/);
    expect(src).toMatch(/<TabsTrigger value="deck">Deck<\/TabsTrigger>/);
    expect(src).toMatch(/<TabsTrigger value="stats">Stats<\/TabsTrigger>/);
    expect(src).not.toMatch(/value="quick/);
  });
});
