"use client";

import { useMemo, useSyncExternalStore } from "react";
import { cartStore } from "@/lib/cart-store";

export function useCart() {
  const lines = useSyncExternalStore(cartStore.subscribe, cartStore.getSnapshot, cartStore.getServerSnapshot);
  const summary = useMemo(
    () => ({
      count: lines.reduce((n, l) => n + l.quantity, 0),
      subtotal: Math.round(lines.reduce((s, l) => s + l.unitPrice * l.quantity, 0) * 100) / 100,
    }),
    [lines],
  );
  return {
    lines,
    ...summary,
    add: cartStore.add,
    setQuantity: cartStore.setQuantity,
    remove: cartStore.remove,
    clear: cartStore.clear,
    reconcile: cartStore.reconcile,
  };
}
