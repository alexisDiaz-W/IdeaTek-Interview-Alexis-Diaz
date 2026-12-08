import type { StatusIndicatorProps } from "@cloudscape-design/components/status-indicator";
import type { Status } from "@/lib/work-order";

export const STATUS_TYPE: Record<Status, StatusIndicatorProps.Type> = {
  New: "pending",
  Scheduled: "info",
  "In Progress": "in-progress",
  Completed: "success",
  Cancelled: "stopped",
};
