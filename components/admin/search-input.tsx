"use client";

import { useEffect, useState } from "react";
import { SearchIcon } from "@/components/ui/icons";
import { useDebouncedValue } from "@/hooks/use-debounced";

export function SearchInput({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  const [local, setLocal] = useState(value);
  const debounced = useDebouncedValue(local, 350);
  useEffect(() => {
    if (debounced !== value) onChange(debounced);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debounced]);
  // Sync from outside (e.g. back/forward navigation) without an effect.
  const [lastValue, setLastValue] = useState(value);
  if (lastValue !== value) {
    setLastValue(value);
    setLocal(value);
  }
  return (
    <div className="relative min-w-0 flex-1">
      <SearchIcon size={18} className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-muted" />
      <input
        type="search"
        value={local}
        onChange={(e) => setLocal(e.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        className="h-11 w-full rounded-md border border-border bg-surface ps-10 pe-3 text-sm placeholder:text-subtle focus:border-ring focus:ring-2 focus:ring-ring/20 focus:outline-none"
      />
    </div>
  );
}
