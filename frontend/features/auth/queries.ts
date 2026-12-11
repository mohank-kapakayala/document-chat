"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { Credentials, SignupInput } from "@/lib/contracts";
import { authApi } from "@/lib/api/auth";
import { clearLocalData } from "@/lib/data/local-store";

export const meQueryKey = ["auth", "me"] as const;

export function useMe() {
  return useQuery({
    queryKey: meQueryKey,
    queryFn: authApi.me,
    staleTime: 5 * 60_000,
  });
}

export function useLogin() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: Credentials) => authApi.login(input),
    onSuccess: (user) => {
      // Never carry a previous user's cache or sample data into a new session.
      qc.clear();
      clearLocalData();
      qc.setQueryData(meQueryKey, user);
    },
  });
}

export function useSignup() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: SignupInput) => authApi.signup(input),
    onSuccess: (user) => {
      qc.clear();
      clearLocalData();
      qc.setQueryData(meQueryKey, user);
    },
  });
}

export function useLogout() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: authApi.logout,
    onSettled: () => {
      qc.clear();
      clearLocalData();
      // Hard navigation flushes all in-memory state, not just the query cache.
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- intentional hard navigation: flushes all in-memory user state
      window.location.assign("/login");
    },
  });
}
