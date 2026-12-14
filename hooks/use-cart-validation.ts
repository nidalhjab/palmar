"use client";

import { useQuery } from "@tanstack/react-query";
import { useEffect, useMemo } from "react";
import { useCart } from "./use-cart";
import { storefrontApi } from "@/services/storefront-api";
import { queryKeys } from "@/lib/query-keys";
import type { CartValidationLine } from "@/types/dto";

/**
 * Revalidates the cart against the server (availability + current prices) and reconciles the local cart.
 * The server is authoritative; local prices are display-only.
 */
export function useCartValidation() {
  const cart = useCart();
  const lines = useMemo(() => cart.lines.map((l) => ({ variantId: l.variantId, quantity: l.quantity })), [cart.lines]);

  const query = useQuery({
    queryKey: queryKeys.cart.validation(lines),
    queryFn: () => storefrontApi.validateCart(lines),
    enabled: lines.length > 0,
    staleTime: 15_000,
    placeholderData: (prev) => prev,
  });

  const byVariant = useMemo(() => new Map<string, CartValidationLine>((query.data ?? []).map((v) => [v.variantId, v])), [query.data]);

  useEffect(() => {
    if (query.data) cart.reconcile(query.data);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query.data]);

  const issues = (query.data ?? []).filter((v) => v.status !== "ok" && !(v.status === "insufficient" && v.available >= (cart.lines.find((l) => l.variantId === v.variantId)?.quantity ?? 0)));
  const blocking = (query.data ?? []).some((v) => v.status === "unavailable" || v.status === "out_of_stock");
  const verifiedSubtotal = cart.lines.reduce((s, l) => s + (byVariant.get(l.variantId)?.unitPrice ?? l.unitPrice) * l.quantity, 0);

  return { ...query, byVariant, issues, blocking, verifiedSubtotal: Math.round(verifiedSubtotal * 100) / 100 };
}
