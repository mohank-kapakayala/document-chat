import { API_ROUTES } from '@/constants';
import { userSchema } from '@/types/auth';
import type { Credentials, SignupInput, User } from '@/types/auth';
import { apiFetch } from './client';

export const authApi = {
  me: (): Promise<User> => apiFetch(API_ROUTES.me, { schema: userSchema }),
  login: (input: Credentials): Promise<User> =>
    apiFetch(API_ROUTES.login, { method: 'POST', body: input, schema: userSchema }),
  signup: (input: SignupInput): Promise<User> =>
    apiFetch(API_ROUTES.signup, { method: 'POST', body: input, schema: userSchema }),
  logout: (): Promise<void> => apiFetch(API_ROUTES.logout, { method: 'POST' }),
  // Permanently deletes the account and everything in it; needs the current password.
  deleteAccount: (password: string): Promise<void> =>
    apiFetch(API_ROUTES.account, { method: 'DELETE', body: { password } }),
};
