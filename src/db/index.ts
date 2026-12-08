import { neonConfig, Pool } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-serverless";
import ws from "ws";
import * as schema from "./schema";

// Node < 22 has no global WebSocket (needed by the Neon Pool driver for transactions).
if (typeof WebSocket === "undefined") {
  neonConfig.webSocketConstructor = ws;
}

export function isDbConfigured(): boolean {
  return Boolean(process.env.DATABASE_URL);
}

function createDb() {
  if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL is not set. Add the Neon integration in Vercel or set it in .env.local.");
  }
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  return drizzle({ client: pool, schema });
}

type Db = ReturnType<typeof createDb>;

// Created lazily so builds without DATABASE_URL don't fail at import time.
const globalForDb = globalThis as unknown as { __db?: Db };

export function getDb(): Db {
  globalForDb.__db ??= createDb();
  return globalForDb.__db;
}
