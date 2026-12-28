"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { adminApi } from "@/services/admin-api";
import { queryKeys } from "@/lib/query-keys";
import type { SaleInput } from "@/schemas/sale";

export function useSales(params: { q?: string; status?: string; page: number }) {
  return useQuery({ queryKey: queryKeys.admin.sales.list(params), queryFn: () => adminApi.sales(params), placeholderData: keepPreviousData });
}

/** Sales change customer prices, so product lists (which show the sale price) refresh too. */
function useInvalidateSales() {
  const qc = useQueryClient();
  return () => Promise.all([qc.invalidateQueries({ queryKey: queryKeys.admin.sales.all }), qc.invalidateQueries({ queryKey: queryKeys.admin.products.all })]);
}

export function useSaveSale(id?: string) {
  const invalidate = useInvalidateSales();
  return useMutation({
    mutationFn: (input: SaleInput) => (id ? adminApi.updateSale(id, input) : adminApi.createSale(input)),
    onSuccess: invalidate,
  });
}

export function useEndSale() {
  const invalidate = useInvalidateSales();
  return useMutation({ mutationFn: (id: string) => adminApi.endSale(id), onSuccess: invalidate });
}
