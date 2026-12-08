CREATE TYPE "public"."import_source" AS ENUM('seed', 'upload', 'reimport');--> statement-breakpoint
CREATE TYPE "public"."priority" AS ENUM('Low', 'Medium', 'High');--> statement-breakpoint
CREATE TYPE "public"."rejection_status" AS ENUM('open', 'resolved', 'discarded');--> statement-breakpoint
CREATE TYPE "public"."status" AS ENUM('New', 'Scheduled', 'In Progress', 'Completed', 'Cancelled');--> statement-breakpoint
CREATE TYPE "public"."user_role" AS ENUM('dispatcher', 'technician', 'admin');--> statement-breakpoint
CREATE TABLE "import_batches" (
	"id" serial PRIMARY KEY NOT NULL,
	"filename" text NOT NULL,
	"source" "import_source" NOT NULL,
	"uploaded_by" text NOT NULL,
	"uploaded_at" timestamp with time zone DEFAULT now() NOT NULL,
	"total_rows" integer DEFAULT 0 NOT NULL,
	"accepted_count" integer DEFAULT 0 NOT NULL,
	"rejected_count" integer DEFAULT 0 NOT NULL,
	"warnings" jsonb DEFAULT '[]'::jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "import_rejections" (
	"id" serial PRIMARY KEY NOT NULL,
	"batch_id" integer NOT NULL,
	"row_number" integer NOT NULL,
	"raw" jsonb NOT NULL,
	"reasons" jsonb NOT NULL,
	"status" "rejection_status" DEFAULT 'open' NOT NULL,
	"resolved_work_order_id" text,
	"resolved_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"role" "user_role" NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "users_name_unique" UNIQUE("name")
);
--> statement-breakpoint
CREATE TABLE "work_orders" (
	"id" text PRIMARY KEY NOT NULL,
	"customer" text NOT NULL,
	"town" text NOT NULL,
	"issue" text NOT NULL,
	"priority" "priority" NOT NULL,
	"status" "status" DEFAULT 'New' NOT NULL,
	"assigned_to_user_id" integer,
	"created_date" date NOT NULL,
	"due_date" date NOT NULL,
	"completed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "import_rejections" ADD CONSTRAINT "import_rejections_batch_id_import_batches_id_fk" FOREIGN KEY ("batch_id") REFERENCES "public"."import_batches"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "import_rejections" ADD CONSTRAINT "import_rejections_resolved_work_order_id_work_orders_id_fk" FOREIGN KEY ("resolved_work_order_id") REFERENCES "public"."work_orders"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "work_orders" ADD CONSTRAINT "work_orders_assigned_to_user_id_users_id_fk" FOREIGN KEY ("assigned_to_user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "import_rejections_status_batch_idx" ON "import_rejections" USING btree ("status","batch_id");--> statement-breakpoint
CREATE INDEX "wo_open_due_idx" ON "work_orders" USING btree ("due_date") WHERE status NOT IN ('Completed', 'Cancelled');--> statement-breakpoint
CREATE INDEX "wo_open_tech_due_idx" ON "work_orders" USING btree ("assigned_to_user_id","due_date") WHERE status NOT IN ('Completed', 'Cancelled');--> statement-breakpoint
CREATE INDEX "wo_status_idx" ON "work_orders" USING btree ("status");