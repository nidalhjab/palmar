"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { adminApi } from "@/services/admin-api";
import { queryKeys } from "@/lib/query-keys";

export function useAdminMe() {
  return useQuery({ queryKey: queryKeys.admin.me, queryFn: adminApi.me, staleTime: 5 * 60_000 });
}

export function useLogin() {
  return useMutation({ mutationFn: adminApi.login });
}

export function useLogout() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: adminApi.logout,
    onSettled: () => {
      qc.clear();
      // Full navigation on purpose: drops cached admin data and re-runs the server-side guard.
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      window.location.assign("/adminPalmar/login");
    },
  });
}

export function useChangePassword() {
  return useMutation({ mutationFn: adminApi.changePassword });
}
