// Applies pending SQL migrations from ./drizzle. Runs as part of `npm run build`, so each Vercel
// deploy migrates its own Neon database/branch before the app is built.
import { config } from "dotenv";
import { neonConfig, Pool } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-serverless";
import { migrate } from "drizzle-orm/neon-serverless/migrator";
import ws from "ws";

config({ path: ".env.local", quiet: true });

async function main() {
  const url = process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL;
  if (!url) {
    console.warn("[migrate] DATABASE_URL not set, skipping migrations.");
    return;
  }
  if (typeof WebSocket === "undefined") neonConfig.webSocketConstructor = ws;
  const pool = new Pool({ connectionString: url });
  try {
    await migrate(drizzle({ client: pool }), { migrationsFolder: "./drizzle" });
    console.log("[migrate] Migrations applied.");
  } finally {
    await pool.end();
  }
}

main().catch((e) => {
  console.error("[migrate] Failed:", e);
  process.exit(1);
});
