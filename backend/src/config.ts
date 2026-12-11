import { z } from "zod";

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(4000),
  /** Unset = in-memory storage (development only; everything is lost on restart). */
  DATABASE_URL: z.string().optional(),
  ALLOWED_ORIGINS: z.string().default("http://localhost:3000"),
  SESSION_TTL_DAYS: z.coerce.number().positive().default(7),
  COOKIE_SECURE: z.enum(["true", "false"]).optional(),
  /** Express "trust proxy" setting. Default trusts only the local Next.js rewrite hop. */
  TRUST_PROXY: z.string().default("loopback"),
  /** Claude model for answers. The SDK reads ANTHROPIC_API_KEY itself. */
  ANSWER_MODEL: z.string().default("claude-opus-5-5"),
  UPLOAD_MAX_MB: z.coerce.number().positive().max(100).default(25),
  /** Cosine similarity a chunk needs to count as support for an answer (0-1). */
  RETRIEVAL_MIN_SIMILARITY: z.coerce.number().min(0).max(1).default(0.6),
});

export interface AppConfig {
  nodeEnv: "development" | "test" | "production";
  port: number;
  /** Null means in-memory storage. */
  databaseUrl: string | null;
  allowedOrigins: string[];
  sessionTtlMs: number;
  cookieSecure: boolean;
  trustProxy: string;
  /** Turned off in tests only. */
  rateLimit: boolean;
  answerModel: string;
  uploadMaxBytes: number;
  retrievalMinSimilarity: number;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  const parsed = envSchema.safeParse(env);
  if (!parsed.success) {
    // Report which variables are wrong, never their values.
    const fields = parsed.error.issues.map((i) => i.path.join(".")).join(", ");
    throw new Error(`Invalid environment configuration: ${fields}`);
  }
  const e = parsed.data;
  const databaseUrl = e.DATABASE_URL?.trim() || null;
  if (!databaseUrl && e.NODE_ENV === "production") {
    throw new Error("Invalid environment configuration: DATABASE_URL is required in production");
  }
  return {
    nodeEnv: e.NODE_ENV,
    port: e.PORT,
    databaseUrl,
    allowedOrigins: e.ALLOWED_ORIGINS.split(",").map((s) => s.trim()).filter(Boolean),
    sessionTtlMs: e.SESSION_TTL_DAYS * 24 * 60 * 60 * 1000,
    cookieSecure: e.COOKIE_SECURE ? e.COOKIE_SECURE === "true" : e.NODE_ENV === "production",
    trustProxy: e.TRUST_PROXY,
    rateLimit: e.NODE_ENV !== "test",
    answerModel: e.ANSWER_MODEL,
    uploadMaxBytes: e.UPLOAD_MAX_MB * 1024 * 1024,
    retrievalMinSimilarity: e.RETRIEVAL_MIN_SIMILARITY,
  };
}
