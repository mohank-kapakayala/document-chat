import pg from "pg";
import { createApp } from "./app.ts";
import { createPgAuthRepository } from "./auth/repository.ts";
import { loadConfig } from "./config.ts";

const config = loadConfig();
const pool = new pg.Pool({ connectionString: config.databaseUrl, max: 10 });
pool.on("error", (err) => console.error("[db] idle client error:", err.message));

const authRepo = createPgAuthRepository(pool);
const app = createApp({ config, authRepo });

const server = app.listen(config.port, () => {
  console.log(`API listening on http://localhost:${config.port}`);
});

// Expired sessions are already rejected on read; this just keeps the table small.
const sweep = setInterval(() => {
  authRepo.deleteExpiredSessions(new Date()).catch((err: Error) => {
    console.error("[sessions] cleanup failed:", err.message);
  });
}, 60 * 60 * 1000);
sweep.unref();

function shutdown(signal: string) {
  console.log(`${signal} received, shutting down`);
  clearInterval(sweep);
  server.close(() => {
    pool.end().finally(() => process.exit(0));
  });
  setTimeout(() => process.exit(1), 10_000).unref();
}
process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));
