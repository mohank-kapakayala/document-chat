/**
 * Auth request/response contract. Mirrors frontend/lib/contracts.ts; move both
 * into packages/shared once the pnpm workspace exists (design doc D5).
 */
import { z } from "zod";

const email = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email("Enter a valid email address").max(254));

export const credentialsSchema = z.object({
  email,
  // Upper bound keeps hashing cost bounded for hostile input.
  password: z.string().min(1, "Enter your password").max(128),
});
export type Credentials = z.infer<typeof credentialsSchema>;

export const signupSchema = z.object({
  name: z.string().trim().min(1, "Enter your name").max(80),
  email,
  password: z
    .string()
    .min(10, "Use at least 10 characters")
    .max(128, "Use at most 128 characters"),
});
export type SignupInput = z.infer<typeof signupSchema>;

export interface PublicUser {
  id: string;
  email: string;
  name: string;
}

/** Deleting an account needs the current password, so a stolen session alone can't do it. */
export const deleteAccountSchema = z.object({
  password: z.string().min(1, "Enter your password").max(128),
});
