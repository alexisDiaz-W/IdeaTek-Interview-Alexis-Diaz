"use client";

import { useState, useTransition } from "react";
import Alert from "@cloudscape-design/components/alert";
import Badge from "@cloudscape-design/components/badge";
import Box from "@cloudscape-design/components/box";
import Button from "@cloudscape-design/components/button";
import ExpandableSection from "@cloudscape-design/components/expandable-section";
import Header from "@cloudscape-design/components/header";
import Link from "@cloudscape-design/components/link";
import SpaceBetween from "@cloudscape-design/components/space-between";
import StatusIndicator, { type StatusIndicatorProps } from "@cloudscape-design/components/status-indicator";
import Table from "@cloudscape-design/components/table";
import { loadSampleDataAction, type LoadSampleState } from "@/app/actions";
import type { LatestImport, WorkOrderRow } from "@/lib/queries";
import type { Priority, Status } from "@/lib/work-order";
import { useFollow } from "./use-navigate";

const STATUS_TYPE: Record<Status, StatusIndicatorProps.Type> = {
  New: "pending",
  Scheduled: "info",
  "In Progress": "in-progress",
  Completed: "success",
  Cancelled: "stopped",
};

const PRIORITY_COLOR = {
  High: "severity-high",
  Medium: "severity-medium",
  Low: "severity-low",
} as const satisfies Record<Priority, string>;

export function WorkOrdersView({
  workOrders,
  latestImport,
}: {
  workOrders: WorkOrderRow[];
  latestImport: LatestImport | null;
}) {
  const [pending, startTransition] = useTransition();
  const onFollow = useFollow();
  const [result, setResult] = useState<LoadSampleState | null>(null);

  const loadSample = () =>
    startTransition(async () => {
      setResult(await loadSampleDataAction());
    });

  return (
    <SpaceBetween size="l">
      {result?.error && (
        <Alert type="error" dismissible onDismiss={() => setResult(null)} header="Import failed">
          {result.error}
        </Alert>
      )}
      {result?.message && (
        <Alert type="success" dismissible onDismiss={() => setResult(null)}>
          {result.message}
        </Alert>
      )}

      <Table
        variant="full-page"
        stickyHeader
        trackBy="id"
        items={workOrders}
        header={
          <Header
            variant="awsui-h1-sticky"
            counter={`(${workOrders.length})`}
            description="Fiber repair and install work orders, soonest due first."
            actions={
              <Button variant="primary" href="/work-orders/new" onFollow={onFollow}>
                Create work order
              </Button>
            }
          >
            Work orders
          </Header>
        }
        columnDefinitions={[
          {
            id: "id",
            header: "ID",
            isRowHeader: true,
            cell: (w) => (
              <Link href={`/work-orders/${w.id}`} onFollow={onFollow}>
                {w.id}
              </Link>
            ),
          },
          { id: "customer", header: "Customer", cell: (w) => w.customer },
          { id: "town", header: "Town", cell: (w) => w.town },
          { id: "issue", header: "Issue", cell: (w) => w.issue },
          {
            id: "priority",
            header: "Priority",
            cell: (w) => <Badge color={PRIORITY_COLOR[w.priority]}>{w.priority}</Badge>,
          },
          {
            id: "status",
            header: "Status",
            cell: (w) => <StatusIndicator type={STATUS_TYPE[w.status]}>{w.status}</StatusIndicator>,
          },
          { id: "assignedTo", header: "Technician", cell: (w) => w.assignedTo ?? <Box color="text-status-inactive">Unassigned</Box> },
          { id: "created", header: "Created", cell: (w) => w.createdDate },
          {
            id: "due",
            header: "Due",
            cell: (w) =>
              w.pastDue ? (
                <SpaceBetween direction="horizontal" size="xs">
                  <span>{w.dueDate}</span>
                  <Badge color="red">Past due</Badge>
                </SpaceBetween>
              ) : (
                w.dueDate
              ),
          },
        ]}
        empty={
          <Box textAlign="center" color="inherit" padding="l">
            <SpaceBetween size="s">
              <b>No work orders</b>
              <Box variant="p" color="inherit">
                Load the sample CSV to get started.
              </Box>
              <Button variant="primary" loading={pending} onClick={loadSample}>
                Load sample data
              </Button>
            </SpaceBetween>
          </Box>
        }
      />

      {latestImport && <LatestImportReport batch={latestImport} />}
    </SpaceBetween>
  );
}

function LatestImportReport({ batch }: { batch: LatestImport }) {
  return (
    <ExpandableSection
      variant="container"
      headerText="Latest import"
      headerDescription={`${batch.filename}: ${batch.totalRows} rows, ${batch.acceptedCount} accepted, ${batch.rejectedCount} rejected`}
      defaultExpanded={batch.rejectedCount > 0}
    >
      <SpaceBetween size="m">
        {batch.rejections.length > 0 && (
          <Table
            variant="embedded"
            header={<Header variant="h3">Rejected rows</Header>}
            items={batch.rejections}
            trackBy="id"
            columnDefinitions={[
              { id: "row", header: "Row", cell: (r) => r.rowNumber },
              { id: "id", header: "ID", cell: (r) => r.raw.id || "—" },
              { id: "customer", header: "Customer", cell: (r) => r.raw.customer || "—" },
              {
                id: "reasons",
                header: "Reasons",
                cell: (r) => (
                  <SpaceBetween size="xxxs">
                    {r.reasons.map((reason) => (
                      <StatusIndicator key={reason} type="error">
                        {reason}
                      </StatusIndicator>
                    ))}
                  </SpaceBetween>
                ),
              },
            ]}
          />
        )}
        {batch.warnings.length > 0 && (
          <div>
            <Box variant="h3">Normalized values</Box>
            <ul>
              {batch.warnings.map((w) => (
                <li key={w}>{w}</li>
              ))}
            </ul>
          </div>
        )}
      </SpaceBetween>
    </ExpandableSection>
  );
}
