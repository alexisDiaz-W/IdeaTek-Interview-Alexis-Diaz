-- Enforces the work order status flow in the database, mirroring src/lib/status.ts:
--   New -> Scheduled -> In Progress -> Completed (one step, forward only)
--   any status except Cancelled -> Cancelled
-- Inserts (create/import) are not affected; new rows are validated by the app and the CHECK constraint.
CREATE OR REPLACE FUNCTION enforce_work_order_status_flow() RETURNS trigger AS $$
BEGIN
  IF NEW.status = OLD.status THEN
    RETURN NEW;
  END IF;
  IF NEW.status = 'Cancelled' AND OLD.status <> 'Cancelled' THEN
    RETURN NEW;
  END IF;
  IF OLD.status::text || ' -> ' || NEW.status::text IN (
    'New -> Scheduled',
    'Scheduled -> In Progress',
    'In Progress -> Completed'
  ) THEN
    RETURN NEW;
  END IF;
  RAISE EXCEPTION 'Invalid status transition for %: % -> %', OLD.id, OLD.status, NEW.status
    USING ERRCODE = 'check_violation';
END;
$$ LANGUAGE plpgsql;
--> statement-breakpoint
DROP TRIGGER IF EXISTS work_orders_status_flow ON work_orders;
--> statement-breakpoint
CREATE TRIGGER work_orders_status_flow
  BEFORE UPDATE OF status ON work_orders
  FOR EACH ROW EXECUTE FUNCTION enforce_work_order_status_flow();
