"use client";

import Alert from "@cloudscape-design/components/alert";
import Table from "@cloudscape-design/components/table";
import Header from "@cloudscape-design/components/header";

export function NotConfigured() {
  return (
    <Alert type="warning" header="Database not configured">
      DATABASE_URL is not set. In Vercel, add the Neon integration to this project (Storage → Neon) and
      redeploy. Locally, run <code>vercel env pull .env.local</code> or copy <code>.env.example</code> to{" "}
      <code>.env.local</code>.
    </Alert>
  );
}

export function LoadingTable() {
  return (
    <Table
      variant="full-page"
      header={<Header variant="awsui-h1-sticky">Work orders</Header>}
      columnDefinitions={[]}
      items={[]}
      loading
      loadingText="Loading work orders"
    />
  );
}
