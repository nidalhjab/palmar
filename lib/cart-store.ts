"use client";

import { MAX_LINE_QUANTITY } from "@/lib/inventory";

/** A cart line identifies one exact sellable variant. Price here is for display only — the server re-prices at checkout. */
export type CartLine = {
  variantId: string;
  productId: string;
  slug: string;
  title: string;
  titleAr: string | null;
  image: string | null;
  colorEn: string | null;
  colorAr: string | null;
  colorHex: string | null;
  size: string | null;
  unitPrice: number;
  /** Regular price while the item is on sale (display only). */
  compareAtPrice?: number | null;
  quantity: number;
  maxQuantity: number;
};

const STORAGE_KEY = "palmar-cart-v1";
const EMPTY: CartLine[] = [];
let lines: CartLine[] = EMPTY;
let loaded = false;
const listeners = new Set<() => void>();

function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? (JSON.parse(raw) as CartLine[]) : [];
    lines = Array.isArray(parsed) ? parsed.filter((l) => l && typeof l.variantId === "string" && l.quantity > 0) : [];
  } catch {
    lines = [];
  }
  window.addEventListener("storage", (e) => {
    if (e.key !== STORAGE_KEY) return;
    loaded = false;
    load();
    emit();
  });
}

function emit() {
  listeners.forEach((l) => l());
}

function commit(next: CartLine[]) {
  lines = next;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    /* storage full or disabled — cart still works for this session */
  }
  emit();
}

const cap = (qty: number, max: number) => Math.max(1, Math.min(qty, max, MAX_LINE_QUANTITY));

export const cartStore = {
  subscribe(cb: () => void) {
    load();
    listeners.add(cb);
    return () => listeners.delete(cb);
  },
  getSnapshot() {
    load();
    return lines;
  },
  getServerSnapshot() {
    return EMPTY;
  },
  /** Adds a variant, merging with an existing line for the same variant. Returns the resulting quantity. */
  add(line: Omit<CartLine, "quantity">, quantity: number) {
    load();
    const existing = lines.find((l) => l.variantId === line.variantId);
    if (existing) {
      const qty = cap(existing.quantity + quantity, line.maxQuantity);
      commit(lines.map((l) => (l.variantId === line.variantId ? { ...l, ...line, quantity: qty } : l)));
      return qty;
    }
    const qty = cap(quantity, line.maxQuantity);
    commit([...lines, { ...line, quantity: qty }]);
    return qty;
  },
  setQuantity(variantId: string, quantity: number) {
    commit(lines.map((l) => (l.variantId === variantId ? { ...l, quantity: cap(quantity, l.maxQuantity) } : l)));
  },
  remove(variantId: string) {
    commit(lines.filter((l) => l.variantId !== variantId));
  },
  clear() {
    commit([]);
  },
  /** Applies authoritative server data (price, max available) after validation. */
  reconcile(updates: { variantId: string; unitPrice: number | null; compareAtPrice?: number | null; available: number }[]) {
    let changed = false;
    const next = lines.map((l) => {
      const u = updates.find((x) => x.variantId === l.variantId);
      if (!u) return l;
      const unitPrice = u.unitPrice ?? l.unitPrice;
      const compareAtPrice = u.unitPrice === null ? (l.compareAtPrice ?? null) : (u.compareAtPrice ?? null);
      const maxQuantity = u.available > 0 ? u.available : l.maxQuantity;
      const quantity = u.available > 0 ? Math.min(l.quantity, u.available) : l.quantity;
      if (unitPrice !== l.unitPrice || compareAtPrice !== (l.compareAtPrice ?? null) || maxQuantity !== l.maxQuantity || quantity !== l.quantity) changed = true;
      return { ...l, unitPrice, compareAtPrice, maxQuantity, quantity };
    });
    if (changed) commit(next);
  },
};
