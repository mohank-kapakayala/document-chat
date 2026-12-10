"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { Credentials, SignupInput } from "@/lib/contracts";
import { authStore } from "@/lib/data/local-store";

export const meQueryKey = ["auth", "me"] as const;

export function useMe() {
  return useQuery({
    queryKey: meQueryKey,
    queryFn: authStore.me,
    staleTime: 5 * 60_000,
  });
}

export function useLogin() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: Credentials) => authStore.login(input),
    onSuccess: (user) => {
      qc.clear(); // never carry a previous user's cache into a new session
      qc.setQueryData(meQueryKey, user);
    },
  });
}

export function useSignup() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: SignupInput) => authStore.signup(input),
    onSuccess: (user) => {
      qc.clear();
      qc.setQueryData(meQueryKey, user);
    },
  });
}

export function useLogout() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: authStore.logout,
    onSettled: () => {
      qc.clear();
      // Hard navigation flushes all in-memory state, not just the query cache.
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- intentional hard navigation: flushes all in-memory user state
      window.location.assign("/login");
    },
  });
}
