# IdeaTek-Interview-Alexis-Diaz
Public repo for IdeaTek interview process

Internal replacement for a fiber repair/install work-order SaaS tool.
Next.js 16 (App Router) · Neon Postgres · Drizzle ORM · Cloudscape Design System · deployed on Vercel.

## Current scope (v1)
- Loads `example_ideatek_data.csv` and lists the work orders (past-due flagged).
- The CSV goes through a validating import pipeline (`src/lib/csv-import.ts`):
  - It fixes safe problems: casing (`medium` → `Medium`) and US dates (`11/08/2026` → `2026-11-08`). Each fix is recorded as a warning.
  - It rejects rows that break the rules: missing priority, duplicate id, Completed with no technician, due before created. Rejected rows are stored verbatim with their reasons in `import_rejections`, ready for a later fix-and-re-import screen.

## Deploy (Vercel + Neon)
1. Import this GitHub repo into Vercel.
2. In the Vercel project go to **Storage → Create / Connect Database → Neon** and connect it to all environments. This sets `DATABASE_URL` (and `DATABASE_URL_UNPOOLED`).
3. Redeploy. `npm run build` runs `scripts/migrate.ts` first, so the schema in `drizzle/` is applied to that environment's database automatically.
4. Open the app and click **Load sample data**.

## Local development
```bash
npm install
vercel env pull .env.local     # or copy .env.example to .env.local and fill in the Neon URLs
npm run db:migrate             # apply migrations
npm run db:seed                # optional: load the sample CSV from the CLI (same pipeline as the button)
npm run dev
```

Schema changes: edit `src/db/schema.ts`, then run `npm run db:generate` and commit the new file in `drizzle/`.
