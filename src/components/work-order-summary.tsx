import Box from "@cloudscape-design/components/box";
import Container from "@cloudscape-design/components/container";
import Header from "@cloudscape-design/components/header";
import KeyValuePairs from "@cloudscape-design/components/key-value-pairs";
import StatusIndicator from "@cloudscape-design/components/status-indicator";
import { STATUSES } from "@/lib/work-order";
import type { WorkOrderSummary } from "@/lib/work-order-summary";
import { STATUS_TYPE } from "./status-display";

export function SummaryPanel({ summary }: { summary: WorkOrderSummary }) {
  const { byStatus, pastDue, averageDaysOpen, completedWithoutDate } = summary;
  const count = (value: number) => <Box variant="awsui-value-large">{value}</Box>;

  return (
    <Container header={<Header variant="h2">Summary</Header>}>
      <KeyValuePairs
        columns={4}
        minColumnWidth={130}
        items={[
          ...STATUSES.map((status) => ({
            label: <StatusIndicator type={STATUS_TYPE[status]}>{status}</StatusIndicator>,
            value: count(byStatus[status]),
          })),
          { label: "Past due", value: count(pastDue) },
          {
            label: "Average days open (Completed)",
            value: (
              <>
                <Box variant="awsui-value-large">{averageDaysOpen === null ? "—" : averageDaysOpen.toFixed(1)}</Box>
                {completedWithoutDate > 0 && (
                  <Box color="text-body-secondary" fontSize="body-s">
                    Excludes {completedWithoutDate} with no completion date
                  </Box>
                )}
              </>
            ),
          },
        ]}
      />
    </Container>
  );
}
