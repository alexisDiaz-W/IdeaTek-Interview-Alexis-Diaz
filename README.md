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
- Summary above the list: count by status, past-due count and average days open for Completed orders.
- Work order list with search, filters (status, town, priority), sorting by due date and past-due flags.
- Create and edit forms, validated in the browser and again on the server.
- Status flow, enforced by the app and by a database constraint and trigger.
- Reassignment history: one row per technician per period, so nothing is overwritten. Partial indexes on open orders support past-due queries.
- Export CSV of the list as currently filtered and sorted, with the same columns as the sample file.
- `npm test`: 25 unit tests for status flow, validation, CSV import, list filtering, the summary and CSV export. No automated UI or end-to-end tests.

## What does not work yet
- **Required:** audit log.
- Audit log on each work order: every edit and status change records the field, old and new values, who and when. Creation and CSV import are not logged.
- `npm test`: 22 unit tests for status flow, validation, CSV import, list filtering and the audit log. No automated UI or end-to-end tests.

## What does not work yet
- **Required:** summary counts and average days open, CSV export.
- **Optional:** dispatcher and technician views, uploading a new CSV, fixing and re-importing rejected rows.
- **Roles:** there is no sign-in or admin screen. Every change is attributed to "Dana Dispatcher".

## How I used Claude
I used Claude Code, starting in plan mode with the requirements and my stack choices (Next.js, Vercel, Neon, Cloudscape). I then had it build one feature at a time, and it wrote the code, tests and docs.

What I changed or rejected:
- **Roles:** it recommended real sign-in. I chose a simple role switcher for sake of speed.
- **Bad rows:** it recommended importing rule-breaking rows with a warning. I asked for a rejections table instead, so they can be fixed and re-imported, as with production data we need to be careful about not dropping data without a fallback mechanism.
- **Plan:** I sent it back to cover reassignment history and past-due indexes.

## Before real customer data
1. **Authentication and server-side role checks.** Today anyone with the URL can read and edit everything.
2. **Audit log**, written in the same transaction as each change.
3. **Concurrent edits:** the last save silently wins. Reject saves made from a stale copy.
4. **Separate databases** for production and preview, since every build runs migrations. Test a backup restore.
5. **Migration from the old tool:** get a full export early, confirm its date formats and technician list, and reconcile counts before the contract ends. The sample has no completion dates, so average days open cannot be calculated for imported orders without them.
6. **Volume:** the list loads every order. Add pagination and test with realistic row counts.
7. **End-to-end check** of create, edit, reassign and each status change on the deployed app.
1. **Authentication and server-side role checks.** Today anyone with the URL can read and edit everything. Real exports must also stay out of this public repo.
2. **Concurrent edits:** the last save silently wins. Reject saves made from a stale copy.
3. **Separate databases** for production and preview, since every build runs migrations. Test a backup restore.
4. **Migration from the old tool:** get a full export early, confirm its date formats and technician list, and reconcile counts before the contract ends. The sample has no completion dates, so average days open cannot be calculated for imported orders without them.
5. **Volume:** the list loads every order. Add pagination and test with realistic row counts.
6. **End-to-end check** of create, edit, reassign and each status change on the deployed app.
