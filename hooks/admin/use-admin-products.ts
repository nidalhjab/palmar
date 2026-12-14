"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { adminApi } from "@/services/admin-api";
import { queryKeys } from "@/lib/query-keys";
import type { ProductInput } from "@/schemas/product";

export function useAttributes() {
  return useQuery({ queryKey: queryKeys.admin.attributes, queryFn: adminApi.attributes, staleTime: 10 * 60_000 });
}

export function useAdminProducts(params: { q?: string; categoryId?: string; status?: string; page: number }) {
  return useQuery({ queryKey: queryKeys.admin.products.list(params), queryFn: () => adminApi.products(params), placeholderData: keepPreviousData });
}

export function useAdminProduct(id: string | undefined) {
  return useQuery({ queryKey: queryKeys.admin.products.detail(id ?? ""), queryFn: () => adminApi.product(id!), enabled: !!id, staleTime: 0 });
}

function useInvalidateCatalog() {
  const qc = useQueryClient();
  return () =>
    Promise.all([
      qc.invalidateQueries({ queryKey: queryKeys.admin.products.all }),
      qc.invalidateQueries({ queryKey: queryKeys.admin.inventory.all }),
      qc.invalidateQueries({ queryKey: queryKeys.admin.dashboard }),
    ]);
}

export function useSaveProduct(id?: string) {
  const invalidate = useInvalidateCatalog();
  return useMutation({
    mutationFn: (input: ProductInput) => (id ? adminApi.updateProduct(id, input) : adminApi.createProduct(input)),
    onSuccess: invalidate,
  });
}

export function useProductFlags() {
  const invalidate = useInvalidateCatalog();
  return useMutation({
    mutationFn: ({ id, ...flags }: { id: string; isPublished?: boolean; isFeatured?: boolean }) => adminApi.setProductFlags(id, flags),
    onSuccess: invalidate,
  });
}

export function useArchiveProduct() {
  const invalidate = useInvalidateCatalog();
  return useMutation({ mutationFn: (id: string) => adminApi.archiveProduct(id), onSuccess: invalidate });
}

export function useCreateColor() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: adminApi.createColor, onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.admin.attributes }) });
}

export function useCreateSize() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: adminApi.createSize, onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.admin.attributes }) });
}

export function useUploadImage() {
  return useMutation({ mutationFn: adminApi.uploadImage });
}
