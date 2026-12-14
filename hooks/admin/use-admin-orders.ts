"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { adminApi } from "@/services/admin-api";
import { queryKeys } from "@/lib/query-keys";
import type { OrderAction } from "@/lib/orders/status";

export type OrderFilters = { q?: string; status?: string; from?: string; to?: string; sort?: string; page: number };

export function useOrders(params: OrderFilters) {
  return useQuery({ queryKey: queryKeys.admin.orders.list(params), queryFn: () => adminApi.orders(params), placeholderData: keepPreviousData });
}

export function useOrder(id: string) {
  return useQuery({ queryKey: queryKeys.admin.orders.detail(id), queryFn: () => adminApi.order(id), staleTime: 0 });
}

export function useDashboard() {
  return useQuery({ queryKey: queryKeys.admin.dashboard, queryFn: adminApi.dashboard, staleTime: 15_000 });
}

/** Runs a status action, then refreshes orders, the dashboard and (when stock moved) inventory/products. */
export function useOrderAction() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, action, note }: { id: string; action: OrderAction; note?: string }) => adminApi.orderAction(id, action, note),
    onSettled: (_data, _err, vars) =>
      Promise.all([
        qc.invalidateQueries({ queryKey: queryKeys.admin.orders.all }),
        qc.invalidateQueries({ queryKey: queryKeys.admin.orders.detail(vars.id) }),
        qc.invalidateQueries({ queryKey: queryKeys.admin.dashboard }),
        qc.invalidateQueries({ queryKey: queryKeys.admin.inventory.all }),
        qc.invalidateQueries({ queryKey: queryKeys.admin.products.all }),
      ]),
  });
}
