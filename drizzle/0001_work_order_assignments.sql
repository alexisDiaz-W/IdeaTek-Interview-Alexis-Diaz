CREATE TABLE "work_order_assignments" (
	"id" serial PRIMARY KEY NOT NULL,
	"work_order_id" text NOT NULL,
	"technician_user_id" integer NOT NULL,
	"assigned_at" timestamp with time zone DEFAULT now() NOT NULL,
	"unassigned_at" timestamp with time zone,
	"assigned_by" text NOT NULL
);
--> statement-breakpoint
ALTER TABLE "work_order_assignments" ADD CONSTRAINT "work_order_assignments_work_order_id_work_orders_id_fk" FOREIGN KEY ("work_order_id") REFERENCES "public"."work_orders"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "work_order_assignments" ADD CONSTRAINT "work_order_assignments_technician_user_id_users_id_fk" FOREIGN KEY ("technician_user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "woa_one_open_per_order_idx" ON "work_order_assignments" USING btree ("work_order_id") WHERE unassigned_at IS NULL;--> statement-breakpoint
CREATE INDEX "woa_order_assigned_idx" ON "work_order_assignments" USING btree ("work_order_id","assigned_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "woa_tech_assigned_idx" ON "work_order_assignments" USING btree ("technician_user_id","assigned_at");--> statement-breakpoint
-- Backfill: give work orders imported before this migration an open assignment row.
INSERT INTO "work_order_assignments" ("work_order_id", "technician_user_id", "assigned_at", "assigned_by")
SELECT "id", "assigned_to_user_id", "created_at", 'backfill' FROM "work_orders" WHERE "assigned_to_user_id" IS NOT NULL;
