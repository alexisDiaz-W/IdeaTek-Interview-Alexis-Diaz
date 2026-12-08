"use client";

import { useState, useTransition } from "react";
import Alert from "@cloudscape-design/components/alert";
import Box from "@cloudscape-design/components/box";
import Button from "@cloudscape-design/components/button";
import Header from "@cloudscape-design/components/header";
import Modal from "@cloudscape-design/components/modal";
import SpaceBetween from "@cloudscape-design/components/space-between";
import StatusIndicator from "@cloudscape-design/components/status-indicator";
import Table from "@cloudscape-design/components/table";
import { discardRejectionAction } from "@/app/import-rejections/actions";
import type { OpenRejection } from "@/lib/queries";
import { useFollow } from "./use-navigate";

export function RejectedRows({ rejections }: { rejections: OpenRejection[] }) {
  const onFollow = useFollow();
  const [pending, startTransition] = useTransition();
  const [discarding, setDiscarding] = useState<OpenRejection | null>(null);
  const [error, setError] = useState<string>();

  const discard = (id: number) =>
    startTransition(async () => {
      setError((await discardRejectionAction(id)).error);
      setDiscarding(null);
    });

  return (
    <SpaceBetween size="s">
      {error && (
        <Alert type="error" dismissible onDismiss={() => setError(undefined)}>
          {error}
        </Alert>
      )}
      <Table
        variant="container"
        header={
          <Header
            variant="h2"
            counter={`(${rejections.length})`}
            description="Rows that could not be imported. Fix a row to add it to the work orders, or discard it."
          >
            Rejected rows
          </Header>
        }
        items={rejections}
        trackBy="id"
        wrapLines
        columnDefinitions={[
          { id: "row", header: "Row", cell: (r) => r.rowNumber },
          { id: "file", header: "File", cell: (r) => r.filename },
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
          {
            id: "actions",
            header: "Actions",
            cell: (r) => (
              <SpaceBetween direction="horizontal" size="xs">
                <Button href={`/import-rejections/${r.id}`} onFollow={onFollow} ariaLabel={`Fix row ${r.rowNumber}`}>
                  Fix
                </Button>
                <Button variant="link" onClick={() => setDiscarding(r)} ariaLabel={`Discard row ${r.rowNumber}`}>
                  Discard
                </Button>
              </SpaceBetween>
            ),
          },
        ]}
      />
      <Modal
        visible={discarding != null}
        onDismiss={() => setDiscarding(null)}
        header="Discard rejected row?"
        footer={
          <Box float="right">
            <SpaceBetween direction="horizontal" size="xs">
              <Button variant="link" onClick={() => setDiscarding(null)}>
                Cancel
              </Button>
              <Button variant="primary" loading={pending} onClick={() => discarding && discard(discarding.id)}>
                Discard row
              </Button>
            </SpaceBetween>
          </Box>
        }
      >
        {discarding &&
          `Row ${discarding.rowNumber} of ${discarding.filename} (${discarding.raw.id || "no ID"}) will not be imported.`}
      </Modal>
    </SpaceBetween>
  );
}
