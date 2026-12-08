"use client";

import Box from "@cloudscape-design/components/box";
import Header from "@cloudscape-design/components/header";
import StatusIndicator from "@cloudscape-design/components/status-indicator";
import Table from "@cloudscape-design/components/table";
import type { AssignmentSpan } from "@/lib/work-order-service";

const fmt = (iso: string) =>
  new Date(iso).toLocaleString("en-US", { timeZone: "America/Chicago", dateStyle: "medium", timeStyle: "short" });

export function AssignmentHistory({ spans }: { spans: AssignmentSpan[] }) {
  return (
    <Box margin={{ top: "l" }}>
      <Table
        header={
          <Header variant="h2" counter={`(${spans.length})`} description="Every technician this work order has been assigned to.">
            Assignment history
          </Header>
        }
        items={spans}
        trackBy="id"
        columnDefinitions={[
          { id: "technician", header: "Technician", cell: (s) => s.technician, isRowHeader: true },
          { id: "from", header: "Assigned", cell: (s) => fmt(s.assignedAt) },
          {
            id: "to",
            header: "Until",
            cell: (s) => (s.unassignedAt ? fmt(s.unassignedAt) : <StatusIndicator type="success">Current</StatusIndicator>),
          },
          { id: "by", header: "Assigned by", cell: (s) => s.assignedBy },
        ]}
        empty={<Box color="text-status-inactive">Never assigned</Box>}
      />
    </Box>
  );
}
