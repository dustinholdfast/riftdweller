import type { ReactElement } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CardTile } from "@/components/builder/CardTile";
import { TooltipProvider } from "@/components/ui/tooltip";
import { applyOwnershipFacet, visibilityCards } from "@/lib/collection";
import { setCompletion } from "@/lib/collection";
import { jinxDemoOgn, jinxRebel, makeCard } from "./fixtures/cards";

afterEach(() => cleanup());

function wrap(ui: ReactElement) {
  return render(<TooltipProvider>{ui}</TooltipProvider>);
}

describe("CardTile collection vs builder", () => {
  it("omits Add aria and does not throw without onAdd", () => {
    wrap(
      <CardTile
        card={jinxRebel}
        onPreview={() => {}}
        ownedQty={0}
        onIncrement={() => {}}
        onDecrement={() => {}}
      />,
    );
    expect(screen.queryByRole("button", { name: /Add Jinx/ })).toBeNull();
    fireEvent.click(screen.getAllByText("Jinx, Rebel")[0]!);
  });

  it("builder click still calls onAdd", () => {
    const onAdd = vi.fn();
    wrap(
      <CardTile
        card={jinxRebel}
        onAdd={onAdd}
        onPreview={() => {}}
        onSetChampion={() => {}}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Add Jinx, Rebel" }));
    expect(onAdd).toHaveBeenCalled();
  });
});

describe("setCompletion ignores search-shaped subsets", () => {
  it("visibility without search is stable", () => {
    const alt = makeCard({ ...jinxDemoOgn, id: "ogn-030-a", variant: "a" });
    const pool = [jinxDemoOgn, alt, jinxRebel];
    const visible = visibilityCards(pool, {
      showVariants: false,
      showTokens: false,
    });
    const rows = setCompletion([{ card: jinxDemoOgn, quantity: 1 }], visible);
    const searched = setCompletion(
      [{ card: jinxDemoOgn, quantity: 1 }],
      visibilityCards(pool, { showVariants: false, showTokens: false }),
    );
    expect(rows).toEqual(searched);
    expect(applyOwnershipFacet(visible, "owned", new Map([[jinxDemoOgn.id, 1]]))).toHaveLength(1);
  });
});
