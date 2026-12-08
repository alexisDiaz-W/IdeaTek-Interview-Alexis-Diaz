"use client";

import Box from "@cloudscape-design/components/box";
import Header from "@cloudscape-design/components/header";

export function WorkOrderHeader({ id, customer, town }: { id: string; customer: string; town: string }) {
  return (
    <Box margin={{ bottom: "l" }}>
      <Header variant="h1" description={`${customer} · ${town}`}>
        {id}
      </Header>
    </Box>
  );
}
