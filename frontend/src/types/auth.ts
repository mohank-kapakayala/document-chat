// API contract shared with the Express backend. Move to packages/shared once the
// backend workspace exists, so both sides import the same schemas.
import { z } from 'zod';
import { AUTH_MODE, AUTH_VALIDATION_MESSAGES } from '@/constants';

const PASSWORD_MIN_LENGTH = 10;
const PASSWORD_MAX_LENGTH = 128;
const NAME_MAX_LENGTH = 80;

export const userSchema = z.object({
  id: z.string(),
  email: z.email(),
  name: z.string(),
});
export type User = z.infer<typeof userSchema>;

export const credentialsSchema = z.object({
  email: z.email(AUTH_VALIDATION_MESSAGES.enterValidEmail),
  password: z.string().min(1, AUTH_VALIDATION_MESSAGES.enterPassword),
});
export type Credentials = z.infer<typeof credentialsSchema>;

export const signupSchema = z.object({
  name: z.string().trim().min(1, AUTH_VALIDATION_MESSAGES.enterName).max(NAME_MAX_LENGTH),
  email: z.email(AUTH_VALIDATION_MESSAGES.enterValidEmail),
  password: z
    .string()
    .min(PASSWORD_MIN_LENGTH, AUTH_VALIDATION_MESSAGES.passwordTooShort(PASSWORD_MIN_LENGTH))
    .max(PASSWORD_MAX_LENGTH, AUTH_VALIDATION_MESSAGES.passwordTooLong(PASSWORD_MAX_LENGTH)),
});
export type SignupInput = z.infer<typeof signupSchema>;

export type AuthMode = (typeof AUTH_MODE)[keyof typeof AUTH_MODE];

export type AuthFieldErrors = Partial<Record<'name' | 'email' | 'password', string>>;
