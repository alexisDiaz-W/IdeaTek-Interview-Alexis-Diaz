"use client";

import { useState, useTransition } from "react";
import Alert from "@cloudscape-design/components/alert";
import Badge from "@cloudscape-design/components/badge";
import Box from "@cloudscape-design/components/box";
import Button from "@cloudscape-design/components/button";
import ExpandableSection from "@cloudscape-design/components/expandable-section";
import Header from "@cloudscape-design/components/header";
import Link from "@cloudscape-design/components/link";
import Multiselect from "@cloudscape-design/components/multiselect";
import SpaceBetween from "@cloudscape-design/components/space-between";
import StatusIndicator from "@cloudscape-design/components/status-indicator";
import Table from "@cloudscape-design/components/table";
import TextFilter from "@cloudscape-design/components/text-filter";
import { loadSampleDataAction, type LoadSampleState } from "@/app/actions";
import { toCsv } from "@/lib/csv-export";
import type { LatestImport, WorkOrderRow } from "@/lib/queries";
import { PRIORITIES, STATUSES, todayLocal, type Priority } from "@/lib/work-order";
import { filterAndSort, NO_FILTERS, townOptions, type WorkOrderFilters } from "@/lib/work-order-filter";
import { summarize } from "@/lib/work-order-summary";
import { STATUS_TYPE } from "./status-display";
import { useFollow } from "./use-navigate";
import { SummaryPanel } from "./work-order-summary";

const PRIORITY_COLOR = {
  High: "severity-high",
  Medium: "severity-medium",
  Low: "severity-low",
} as const satisfies Record<Priority, string>;

const DUE_SORT = { sortingField: "dueDate" };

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

  const [filters, setFilters] = useState<WorkOrderFilters>(NO_FILTERS);
  const [latestDueFirst, setLatestDueFirst] = useState(false);

  const visible = filterAndSort(workOrders, filters, latestDueFirst);
  const filtering = Boolean(
    filters.search.trim() || filters.statuses.length || filters.towns.length || filters.priorities.length,
  );
  const updateFilters = (change: Partial<WorkOrderFilters>) => setFilters((current) => ({ ...current, ...change }));
  const clearFilters = () => setFilters(NO_FILTERS);

  // The BOM makes Excel read the file as UTF-8.
  const exportCsv = () =>
    downloadFile(`work-orders-${todayLocal()}.csv`, "﻿" + toCsv(visible), "text/csv;charset=utf-8");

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

      {workOrders.length > 0 && <SummaryPanel summary={summarize(workOrders)} />}

      <Table
        variant="container"
        stickyHeader
        trackBy="id"
        items={visible}
        sortingColumn={DUE_SORT}
        sortingDescending={latestDueFirst}
        onSortingChange={({ detail }) => setLatestDueFirst(detail.isDescending ?? false)}
        filter={
          <SpaceBetween direction="horizontal" size="xs">
            <TextFilter
              filteringText={filters.search}
              filteringPlaceholder="Search work orders"
              filteringAriaLabel="Search by ID, customer, town, issue or technician"
              countText={filtering ? `${visible.length} ${visible.length === 1 ? "match" : "matches"}` : undefined}
              onChange={({ detail }) => updateFilters({ search: detail.filteringText })}
            />
            <FilterSelect
              label="Status"
              options={STATUSES}
              selected={filters.statuses}
              onChange={(statuses) => updateFilters({ statuses })}
            />
            <FilterSelect
              label="Town"
              options={townOptions(workOrders)}
              selected={filters.towns}
              onChange={(towns) => updateFilters({ towns })}
            />
            <FilterSelect
              label="Priority"
              options={PRIORITIES}
              selected={filters.priorities}
              onChange={(priorities) => updateFilters({ priorities })}
            />
            {filtering && <Button onClick={clearFilters}>Clear filters</Button>}
          </SpaceBetween>
        }
        header={
          <Header
            variant="awsui-h1-sticky"
            counter={filtering ? `(${visible.length}/${workOrders.length})` : `(${workOrders.length})`}
            description="Fiber repair and install work orders."
            actions={
              <SpaceBetween direction="horizontal" size="xs">
                <Button iconName="download" disabled={visible.length === 0} onClick={exportCsv}>
                  Export CSV
                </Button>
                <Button variant="primary" href="/work-orders/new" onFollow={onFollow}>
                  Create work order
                </Button>
              </SpaceBetween>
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
            ...DUE_SORT,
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
            {workOrders.length > 0 ? (
              <SpaceBetween size="s">
                <b>No matching work orders</b>
                <Button onClick={clearFilters}>Clear filters</Button>
              </SpaceBetween>
            ) : (
              <SpaceBetween size="s">
                <b>No work orders</b>
                <Box variant="p" color="inherit">
                  Load the sample CSV to get started.
                </Box>
                <Button variant="primary" loading={pending} onClick={loadSample}>
                  Load sample data
                </Button>
              </SpaceBetween>
            )}
          </Box>
        }
      />

      {latestImport && <LatestImportReport batch={latestImport} />}
    </SpaceBetween>
  );
}

function downloadFile(filename: string, content: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

function FilterSelect({
  label,
  options,
  selected,
  onChange,
}: {
  label: string;
  options: readonly string[];
  selected: readonly string[];
  onChange: (values: string[]) => void;
}) {
  const toOption = (value: string) => ({ label: value, value });
  return (
    <div style={{ minWidth: 200, maxWidth: 320 }}>
      <Multiselect
        inlineLabelText={label}
        placeholder="Any"
        options={options.map(toOption)}
        selectedOptions={selected.map(toOption)}
        onChange={({ detail }) => onChange(detail.selectedOptions.map((o) => o.value!))}
        inlineTokens
        keepOpen
      />
    </div>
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
