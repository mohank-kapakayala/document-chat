import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import type { MemoryAuthState } from "../auth/memory-repository.ts";
import type { MemoryDocChatState } from "./store.ts";

/*
 * Development convenience for in-memory mode: the store is saved to a local JSON file and
 * loaded again on startup, so `pnpm dev` restarts (every code change) don't wipe accounts,
 * documents and chats. Not a database: one process, whole-file writes, no migrations.
 * The file holds password hashes, session-token hashes and document text, so it is
 * written owner-only (0600) and must stay out of git (see .gitignore).
 */

const FORMAT_VERSION = 1;
const SAVE_INTERVAL_MS = 2000;

export interface MemorySnapshot {
  auth: MemoryAuthState;
  docChat: MemoryDocChatState;
}

interface SnapshotSource {
  export(): MemorySnapshot;
}

/** Reads a snapshot, or null when there is none. A corrupt or old-format file is ignored with a warning. */
export function loadSnapshot(path: string): MemorySnapshot | null {
  let raw: string;
  try {
    raw = readFileSync(path, "utf8");
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw err;
  }
  try {
    const parsed = JSON.parse(raw) as { version?: number } & Partial<MemorySnapshot>;
    if (parsed.version !== FORMAT_VERSION || !parsed.auth || !parsed.docChat) {
      console.warn("[storage] ignoring snapshot in an unknown format; starting empty");
      return null;
    }
    return { auth: parsed.auth, docChat: parsed.docChat };
  } catch {
    console.warn("[storage] snapshot file is unreadable; starting empty");
    return null;
  }
}

function write(path: string, json: string) {
  mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
  const tmp = `${path}.tmp`;
  writeFileSync(tmp, json, { mode: 0o600 });
  renameSync(tmp, path); // Atomic: a crash never leaves a half-written snapshot.
}

/**
 * Saves the store every couple of seconds when it changed, and once more on shutdown.
 * Returns `flush`, to call synchronously before the process exits.
 */
export function startAutosave(path: string, source: SnapshotSource): { flush(): void; stop(): void } {
  let lastSaved = "";
  const flush = () => {
    try {
      const json = JSON.stringify({ version: FORMAT_VERSION, ...source.export() });
      if (json === lastSaved) return;
      write(path, json);
      lastSaved = json;
    } catch (err) {
      console.error("[storage] snapshot save failed:", err instanceof Error ? err.message : err);
    }
  };
  const timer = setInterval(flush, SAVE_INTERVAL_MS);
  timer.unref();
  return {
    flush,
    stop: () => clearInterval(timer),
  };
}
