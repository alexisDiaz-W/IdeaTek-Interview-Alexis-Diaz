"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Alert from "@cloudscape-design/components/alert";
import Box from "@cloudscape-design/components/box";
import Button from "@cloudscape-design/components/button";
import Container from "@cloudscape-design/components/container";
import Header from "@cloudscape-design/components/header";
import Modal from "@cloudscape-design/components/modal";
import SpaceBetween from "@cloudscape-design/components/space-between";
import StatusIndicator from "@cloudscape-design/components/status-indicator";
import { changeStatusAction } from "@/app/work-orders/actions";
import { nextStatuses } from "@/lib/status";
import type { Status } from "@/lib/work-order";
import { STATUS_TYPE } from "./status-display";

const FLOW: Status[] = ["New", "Scheduled", "In Progress", "Completed"];

const ACTION_LABEL: Partial<Record<Status, string>> = {
  Scheduled: "Mark Scheduled",
  "In Progress": "Start work",
  Completed: "Mark Completed",
};

export function StatusPanel({
  workOrderId,
  status,
  hasTechnician,
}: {
  workOrderId: string;
  status: Status;
  hasTechnician: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string>();
  const [confirmCancel, setConfirmCancel] = useState(false);

  const options = nextStatuses(status);
  const forward = options.find((s) => s !== "Cancelled");
  const canCancel = options.includes("Cancelled");
  const completeBlocked = forward === "Completed" && !hasTechnician;

  const move = (to: Status) =>
    startTransition(async () => {
      setError(undefined);
      const result = await changeStatusAction(workOrderId, to);
      setConfirmCancel(false);
      if (!result.ok) setError(result.formError ?? result.fieldErrors.status ?? "Status change failed");
      else router.refresh();
    });

  return (
    <Box margin={{ bottom: "l" }}>
      <Container
        header={
          <Header
            variant="h2"
            description="New → Scheduled → In Progress → Completed. A work order can be cancelled from any status."
            actions={
              <SpaceBetween direction="horizontal" size="xs">
                {canCancel && (
                  <Button disabled={pending} onClick={() => setConfirmCancel(true)}>
                    Cancel work order
                  </Button>
                )}
                {forward && (
                  <Button
                    variant="primary"
                    loading={pending}
                    disabled={completeBlocked}
                    disabledReason="Assign a technician and save before marking this Completed."
                    onClick={() => move(forward)}
                  >
                    {ACTION_LABEL[forward]}
                  </Button>
                )}
              </SpaceBetween>
            }
          >
            Status
          </Header>
        }
      >
        <SpaceBetween size="m">
          <SpaceBetween direction="horizontal" size="l">
            {FLOW.map((s) => (
              <Box key={s} color={s === status ? "text-body-secondary" : "text-status-inactive"}>
                {s === status ? <StatusIndicator type={STATUS_TYPE[s]}>{s}</StatusIndicator> : s}
              </Box>
            ))}
            {status === "Cancelled" && <StatusIndicator type={STATUS_TYPE.Cancelled}>Cancelled</StatusIndicator>}
          </SpaceBetween>
          {completeBlocked && (
            <Alert type="info">A technician must be assigned before this work order can be marked Completed.</Alert>
          )}
          {status === "Cancelled" && <Box color="text-status-inactive">Cancelled work orders can&apos;t change status.</Box>}
          {error && (
            <Alert type="error" dismissible onDismiss={() => setError(undefined)}>
              {error}
            </Alert>
          )}
        </SpaceBetween>
      </Container>

      <Modal
        visible={confirmCancel}
        onDismiss={() => setConfirmCancel(false)}
        header={`Cancel ${workOrderId}?`}
        footer={
          <Box float="right">
            <SpaceBetween direction="horizontal" size="xs">
              <Button variant="link" onClick={() => setConfirmCancel(false)}>
                Keep work order
              </Button>
              <Button variant="primary" loading={pending} onClick={() => move("Cancelled")}>
                Cancel work order
              </Button>
            </SpaceBetween>
          </Box>
        }
      >
        Cancelling is final. The work order will no longer be able to change status.
      </Modal>
    </Box>
  );
}
