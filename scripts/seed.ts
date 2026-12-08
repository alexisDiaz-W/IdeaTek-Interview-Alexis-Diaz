// Loads example_ideatek_data.csv through the same import pipeline the app uses.
// Usage: npm run db:seed   (reads DATABASE_URL from .env.local)
import { config } from "dotenv";

config({ path: ".env.local", quiet: true });

async function main() {
  const { loadSampleData } = await import("../src/lib/import-service");
  const result = await loadSampleData("seed-script");
  if (result.fileErrors.length) throw new Error(result.fileErrors.join("; "));

  console.log(`Batch #${result.batchId}: ${result.totalRows} rows`);
  console.log(`  accepted (${result.accepted.length}): ${result.accepted.map((r) => r.id).join(", ")}`);
  console.log(`  rejected (${result.rejected.length}):`);
  for (const r of result.rejected) console.log(`    row ${r.rowNumber} ${r.raw.id}: ${r.reasons.join("; ")}`);
  for (const w of result.warnings) console.log(`  warning: ${w}`);
  process.exit(0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
