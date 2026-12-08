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

## Running locally

### Prerequisites
- **Node.js 20.9 or newer** (`node -v`), with npm
- A **Neon Postgres** database. Use the one the Vercel integration created, or a free project at [neon.tech](https://neon.tech).
- Optional: the **Vercel CLI** (`npm i -g vercel`), used to pull env vars

### 1. Clone and install
```bash
git clone https://github.com/alexisDiaz-W/IdeaTek-Interview-Alexis-Diaz.git
cd IdeaTek-Interview-Alexis-Diaz
npm install
```

### 2. Point the app at a database
The app reads `DATABASE_URL` (pooled) and, for migrations, `DATABASE_URL_UNPOOLED` (direct) from `.env.local`. `.env.local` is git-ignored. Pick one of these ways to fill it in.

**Option A: pull from Vercel** (after the Neon integration is connected)
```bash
vercel link                     # select this project
vercel env pull .env.local
```

**Option B: copy from the Neon console**
```bash
cp .env.example .env.local
```
Then open the Neon console → your project → **Connect**. Paste the *pooled* connection string into `DATABASE_URL` and the *direct* one into `DATABASE_URL_UNPOOLED`.

> **Tip:** don't develop against the production database. In Neon, create a branch, e.g. `dev`, and use its connection strings locally. A branch is a free, instant copy you can reset at any time.

### 3. Create the schema
```bash
npm run db:migrate
```
This applies the SQL in `drizzle/` and is safe to re-run, since only pending migrations are applied.

### 4. Load the sample data
Either:
- run `npm run db:seed`, which prints the accepted rows, the rejected rows with reasons, and the normalization warnings, **or**
- start the app and click **Load sample data** on the empty list.

Both use the same import pipeline. Running it again won't create duplicates: every row is rejected as "already exists" and recorded as a new import batch.

### 5. Start the dev server
```bash
npm run dev
```
Open http://localhost:3000.

### Scripts
| Command | What it does |
|---|---|
| `npm run dev` | Dev server with hot reload |
| `npm run build` | Applies migrations (if a DB URL is set), then builds for production |
| `npm start` | Serves the production build |
| `npm run lint` | ESLint |
| `npm test` | Unit tests (status flow, validation, CSV import) with Node's built-in test runner |
| `npm run db:migrate` | Applies pending migrations |
| `npm run db:seed` | Imports `example_ideatek_data.csv` |
| `npm run db:generate` | Writes a new migration after editing `src/db/schema.ts` |
| `npm run db:studio` | Opens Drizzle Studio to browse the tables |

### Changing the schema
Edit `src/db/schema.ts`, then run `npm run db:generate` and review the new SQL file in `drizzle/`. Apply it with `npm run db:migrate` and commit the migration. Vercel applies it on the next deploy.

### Troubleshooting
- **"Database not configured" banner:** `.env.local` is missing or has no `DATABASE_URL`. Restart `npm run dev` after creating it.
- **`[migrate] DATABASE_URL not set, skipping migrations.`:** same cause. The scripts read `.env.local` from the project root.
- **Start over with a clean database:** reset your Neon `dev` branch from the console (or drop its tables), then run `npm run db:migrate` and `npm run db:seed` again.
