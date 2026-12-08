# Fiber work orders

Internal replacement for a work-order SaaS tool. Next.js 16, Neon Postgres, Drizzle, Cloudscape, deployed on Vercel.
Run it: set `DATABASE_URL` in `.env.local`, then `npm install && npm run db:migrate && npm run dev`. Details: [docs/SETUP.md](docs/SETUP.md).

## Assumptions
- Status moves forward one step at a time. "Cancelled from any status" includes Completed, and Cancelled is final.
- Past due means the due date is before today in Central time and the order is not Completed or Cancelled.
- Bad data is rejected, not guessed at. Casing and `MM/DD/YYYY` dates are fixed and reported. Missing priority, duplicate ID, Completed without a technician and due-before-created are rejected and stored with reasons. The sample gives 6 accepted, 4 rejected.
- The summary covers all work orders, whatever the list filters. Days open is calendar days from created to completed (Central time). Imported Completed orders have no completion date, so they are left out of the average.
- The only technicians are the two in the sample (T. Nguyen, D. Ortiz).

## What works
- Loading the sample CSV, with a report of rejected and corrected rows.
- Fixing a rejected row and importing it (same rules as the CSV import), or discarding it. The original values are kept.
- Summary above the list: count by status, past-due count and average days open for Completed orders.
- Work order list with search, filters (status, town, priority), sorting by due date and past-due flags.
- Create and edit forms, validated in the browser and again on the server.
- Status flow, enforced by the app and by a database constraint and trigger.
- Reassignment history: one row per technician per period, so nothing is overwritten. Partial indexes on open orders support past-due queries.
- Export CSV of the list as currently filtered and sorted, with the same columns as the sample file.
- Audit log on each work order: every edit and status change records the field, old and new values, who and when. Creation and CSV import are not logged.
- `npm test`: 31 unit tests for status flow, validation, CSV import, list filtering, the summary, CSV export and the audit log. No automated UI or end-to-end tests.

## What does not work yet
- **Optional:** dispatcher and technician views, uploading a new CSV.
- **Roles:** there is no sign-in or admin screen. Every change is attributed to "Dana Dispatcher".

## How I used Claude
I used Claude Code, starting in plan mode with the requirements and my stack choices (Next.js, Vercel, Neon, Cloudscape). I then had it build one feature at a time, and it wrote the code, tests and docs. Making sure it was creating a new commit for each feature to ensure we stay organized with the amount of changes about to be made

What I changed or rejected:
- **Roles:** it recommended real sign-in. I chose a simple role switcher for sake of speed.
- **Bad rows:** it recommended importing rule-breaking rows with a warning. I asked for a rejections table instead, so they can be fixed and re-imported, as with production data we need to be careful about not dropping data without a fallback mechanism.
- **README** the original README it gave was extremely long

## Before real customer data
- **Authentication and server-side role checks.** Today anyone with the URL can read and edit everything. Would want to integrate with the enterprises auth provider.
- **Concurrent edits:** the last save silently wins. Reject saves made from a stale copy.
- **Separate databases** for production and preview, since every build runs migrations. Test a backup restore.
- **Migration from the old tool:** get a full export early, confirm its date formats and technician list, and reconcile counts before the contract ends. The sample has no completion dates, so average days open cannot be calculated for imported orders without them.
- **Volume:** the list loads every order. Add pagination and test with realistic row counts.
- **End-to-end check** of create, edit, reassign and each status change on the deployed app.
- **Enterprise Readiness** most enterprises likely would not be okay with deploying to Vercel and using Neon, most enterprises would want to deploy to AWS and use a self managed DB.
- **DB BackUp** would likely want a way to backup the Neon DB as it is production data
