"use client";

import type { Ref } from "react";
import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";

export function CardSearch({
  value,
  onChange,
  inputRef,
}: {
  value: string;
  onChange: (value: string) => void;
  inputRef?: Ref<HTMLInputElement>;
}) {
  return (
    <div className="relative">
      <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
      <Input
        ref={inputRef}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Search name or id"
        aria-label="Search cards"
        className="pl-8"
      />
    </div>
  );
}
