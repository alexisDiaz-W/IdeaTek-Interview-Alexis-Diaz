"use client";

import Box from "@cloudscape-design/components/box";
import Header from "@cloudscape-design/components/header";
import Table from "@cloudscape-design/components/table";
import { AUDIT_FIELD_LABELS } from "@/lib/audit";
import type { AuditEntry } from "@/lib/work-order-service";

const fmt = (iso: string) =>
  new Date(iso).toLocaleString("en-US", { timeZone: "America/Chicago", dateStyle: "medium", timeStyle: "short" });

const value = (v: string | null) => v ?? <Box color="text-status-inactive">None</Box>;

export function AuditLog({ entries }: { entries: AuditEntry[] }) {
  return (
    <Box margin={{ top: "l" }}>
      <Table
        header={
          <Header variant="h2" counter={`(${entries.length})`} description="Every edit and status change, newest first.">
            Audit log
          </Header>
        }
        items={entries}
        trackBy="id"
        wrapLines
        columnDefinitions={[
          { id: "when", header: "When", cell: (e) => fmt(e.changedAt) },
          { id: "field", header: "Changed", cell: (e) => AUDIT_FIELD_LABELS[e.field], isRowHeader: true },
          { id: "old", header: "Old value", cell: (e) => value(e.oldValue) },
          { id: "new", header: "New value", cell: (e) => value(e.newValue) },
          { id: "by", header: "Changed by", cell: (e) => e.changedBy },
        ]}
        empty={<Box color="text-status-inactive">No changes recorded</Box>}
      />
    </Box>
  );
}
