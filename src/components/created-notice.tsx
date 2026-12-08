"use client";

import { useState } from "react";
import Alert from "@cloudscape-design/components/alert";
import Box from "@cloudscape-design/components/box";

export function CreatedNotice({ id }: { id: string }) {
  const [visible, setVisible] = useState(true);
  if (!visible) return null;
  return (
    <Box margin={{ bottom: "l" }}>
      <Alert type="success" dismissible onDismiss={() => setVisible(false)}>
        Work order {id} created.
      </Alert>
    </Box>
  );
}
