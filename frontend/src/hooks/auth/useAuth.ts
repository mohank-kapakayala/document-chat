'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { authApi } from '@/api/auth';
import { QUERY_KEYS, ROUTES } from '@/constants';
import type { Credentials, SignupInput, User } from '@/types/auth';

const ME_STALE_TIME_MS = 5 * 60_000;

export function useMe() {
  return useQuery({
    queryKey: QUERY_KEYS.me,
    queryFn: authApi.me,
    staleTime: ME_STALE_TIME_MS,
  });
}

// Shared by login and signup: never carry a previous user's cache or sample
// data into a new session.
function useStartSession() {
  const queryClient = useQueryClient();
  return (user: User) => {
    queryClient.clear();
    queryClient.setQueryData(QUERY_KEYS.me, user);
  };
}

export function useLogin() {
  const startSession = useStartSession();
  return useMutation({
    mutationFn: (input: Credentials) => authApi.login(input),
    onSuccess: startSession,
  });
}

export function useSignup() {
  const startSession = useStartSession();
  return useMutation({
    mutationFn: (input: SignupInput) => authApi.signup(input),
    onSuccess: startSession,
  });
}

export function useLogout() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: authApi.logout,
    onSettled: () => {
      queryClient.clear();
      // Hard navigation flushes all in-memory state, not just the query cache.
      window.location.assign(ROUTES.login);
    },
  });
}

export function useDeleteAccount() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: authApi.deleteAccount,
    onSuccess: () => {
      queryClient.clear();
      window.location.assign(ROUTES.signup);
    },
  });
}
