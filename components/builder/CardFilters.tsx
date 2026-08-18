"use client";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Toggle } from "@/components/ui/toggle";

export type SortKey = "name" | "energy" | "set";

export interface BrowserFilters {
  sets: string[];
  factions: string[];
  rarities: string[];
  types: string[];
  showVariants: boolean;
  showTokens: boolean;
  sort: SortKey;
}

export interface FilterOptions {
  sets: string[];
  factions: string[];
  rarities: string[];
  types: string[];
}

export function CardFilters({
  filters,
  options,
  onChange,
}: {
  filters: BrowserFilters;
  options: FilterOptions;
  onChange: (next: BrowserFilters) => void;
}) {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <FacetMenu
          label="Set"
          options={options.sets}
          selected={filters.sets}
          format={String}
          onChange={(sets) => onChange({ ...filters, sets })}
        />
        <FacetMenu
          label="Domain"
          options={options.factions}
          selected={filters.factions}
          format={prettyLabel}
          onChange={(factions) => onChange({ ...filters, factions })}
        />
        <FacetMenu
          label="Rarity"
          options={options.rarities}
          selected={filters.rarities}
          format={prettyLabel}
          onChange={(rarities) => onChange({ ...filters, rarities })}
        />
        <FacetMenu
          label="Type"
          options={options.types}
          selected={filters.types}
          format={prettyLabel}
          onChange={(types) => onChange({ ...filters, types })}
        />
        <div className="flex items-center gap-1.5">
          <Label htmlFor="card-sort" className="text-xs text-muted-foreground">
            Sort
          </Label>
          <Select
            value={filters.sort}
            onValueChange={(sort) =>
              onChange({ ...filters, sort: sort as SortKey })
            }
          >
            <SelectTrigger id="card-sort" size="sm">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="name">Name</SelectItem>
              <SelectItem value="energy">Energy</SelectItem>
              <SelectItem value="set">Set #</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Toggle
          variant="outline"
          size="sm"
          pressed={filters.showVariants}
          onPressedChange={(showVariants) =>
            onChange({ ...filters, showVariants })
          }
          aria-label="Show variants"
        >
          Show variants
        </Toggle>
        <Toggle
          variant="outline"
          size="sm"
          pressed={filters.showTokens}
          onPressedChange={(showTokens) => onChange({ ...filters, showTokens })}
          aria-label="Show tokens"
        >
          Show tokens
        </Toggle>
      </div>
    </div>
  );
}

function prettyLabel(value: string): string {
  if (!value) return value;
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function FacetMenu({
  label,
  options,
  selected,
  format,
  onChange,
}: {
  label: string;
  options: string[];
  selected: string[];
  format: (value: string) => string;
  onChange: (next: string[]) => void;
}) {
  const selectedSet = new Set(selected.map((s) => s.toLowerCase()));

  function toggle(value: string) {
    const key = value.toLowerCase();
    if (selectedSet.has(key)) {
      onChange(selected.filter((s) => s.toLowerCase() !== key));
    } else {
      onChange([...selected, value]);
    }
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button type="button" variant="outline" size="sm">
          {label}
          {selected.length > 0 ? ` (${selected.length})` : ""}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="min-w-40">
        {options.length === 0 ? (
          <div className="px-2 py-1.5 text-xs text-muted-foreground">
            No options
          </div>
        ) : (
          options.map((opt) => (
            <DropdownMenuCheckboxItem
              key={opt}
              checked={selectedSet.has(opt.toLowerCase())}
              onSelect={(e) => e.preventDefault()}
              onCheckedChange={() => toggle(opt)}
            >
              {format(opt)}
            </DropdownMenuCheckboxItem>
          ))
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
