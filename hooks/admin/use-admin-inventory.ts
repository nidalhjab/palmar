"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { adminApi } from "@/services/admin-api";
import { queryKeys } from "@/lib/query-keys";

export function useInventory(params: { q?: string; categoryId?: string; stock?: string; page: number }) {
  return useQuery({ queryKey: queryKeys.admin.inventory.list(params), queryFn: () => adminApi.inventory(params), placeholderData: keepPreviousData });
}

export function useUpdateStock() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ variantId, stockQuantity }: { variantId: string; stockQuantity: number }) => adminApi.updateStock(variantId, stockQuantity),
    onSuccess: () =>
      Promise.all([
        qc.invalidateQueries({ queryKey: queryKeys.admin.inventory.all }),
        qc.invalidateQueries({ queryKey: queryKeys.admin.products.all }),
        qc.invalidateQueries({ queryKey: queryKeys.admin.dashboard }),
      ]),
  });
}
