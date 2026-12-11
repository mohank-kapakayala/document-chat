import { userSchema, type Credentials, type SignupInput, type User } from "@/lib/contracts";
import { apiFetch } from "./client";

export const authApi = {
  me: (): Promise<User> => apiFetch("/auth/me", { schema: userSchema }),
  login: (input: Credentials): Promise<User> =>
    apiFetch("/auth/login", { method: "POST", body: input, schema: userSchema }),
  signup: (input: SignupInput): Promise<User> =>
    apiFetch("/auth/signup", { method: "POST", body: input, schema: userSchema }),
  logout: (): Promise<void> => apiFetch("/auth/logout", { method: "POST" }),
};
