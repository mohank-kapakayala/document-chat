import { z } from "zod";

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(4000),
  /** Unset = in-memory storage (development only; everything is lost on restart). */
  DATABASE_URL: z.string().optional(),
  /** In-memory mode only: file the store is saved to between restarts. Empty = don't save. */
  MEMORY_SNAPSHOT_FILE: z.string().optional(),
  ALLOWED_ORIGINS: z.string().default("http://localhost:3000"),
  SESSION_TTL_DAYS: z.coerce.number().positive().default(7),
  COOKIE_SECURE: z.enum(["true", "false"]).optional(),
  /** Express "trust proxy" setting. Default trusts only the local Next.js rewrite hop. */
  TRUST_PROXY: z.string().default("loopback"),
  /** Which service writes answers. Gemini needs GEMINI_API_KEY; Anthropic reads ANTHROPIC_API_KEY. */
  ANSWER_PROVIDER: z.enum(["gemini", "anthropic"]).default("gemini"),
  /** Model id for the chosen provider. Defaults per provider below. */
  ANSWER_MODEL: z.string().optional(),
  GEMINI_API_KEY: z.string().optional(),
  UPLOAD_MAX_MB: z.coerce.number().positive().max(100).default(25),
  /** Cosine similarity a chunk needs to count as support for an answer (0-1). */
  // Calibrated for bge-small on sample lease, policy and resume documents: off-topic
  // questions scored 0.29-0.444; short on-topic ones ("education", "what are his skills")
  // as low as 0.47. This gate only saves model calls on clearly off-topic questions; the
  // answer model's quote check is what keeps unsupported text out of answers.
  RETRIEVAL_MIN_SIMILARITY: z.coerce.number().min(0).max(1).default(0.45),
});

const DEFAULT_MODELS = { gemini: "gemini-3.6-flash", anthropic: "claude-opus-5-5" } as const;

export interface AppConfig {
  nodeEnv: "development" | "test" | "production";
  port: number;
  /** Null means in-memory storage. */
  databaseUrl: string | null;
  /** In-memory mode: where to save the store between restarts (development only), or null. */
  memorySnapshotFile: string | null;
  allowedOrigins: string[];
  sessionTtlMs: number;
  cookieSecure: boolean;
  trustProxy: string;
  /** Turned off in tests only. */
  rateLimit: boolean;
  answerProvider: "gemini" | "anthropic";
  answerModel: string;
  /** Only read when the provider is Gemini. Never logged. */
  geminiApiKey: string | undefined;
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
    memorySnapshotFile:
      e.NODE_ENV !== "development" ? null : (e.MEMORY_SNAPSHOT_FILE ?? ".data/memory-store.json").trim() || null,
    allowedOrigins: e.ALLOWED_ORIGINS.split(",").map((s) => s.trim()).filter(Boolean),
    sessionTtlMs: e.SESSION_TTL_DAYS * 24 * 60 * 60 * 1000,
    cookieSecure: e.COOKIE_SECURE ? e.COOKIE_SECURE === "true" : e.NODE_ENV === "production",
    trustProxy: e.TRUST_PROXY,
    rateLimit: e.NODE_ENV !== "test",
    answerProvider: e.ANSWER_PROVIDER,
    answerModel: e.ANSWER_MODEL?.trim() || DEFAULT_MODELS[e.ANSWER_PROVIDER],
    geminiApiKey: e.GEMINI_API_KEY?.trim() || undefined,
    uploadMaxBytes: e.UPLOAD_MAX_MB * 1024 * 1024,
    retrievalMinSimilarity: e.RETRIEVAL_MIN_SIMILARITY,
  };
}
