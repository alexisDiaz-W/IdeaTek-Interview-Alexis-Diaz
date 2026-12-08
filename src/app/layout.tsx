import type { Metadata } from "next";
import { Suspense } from "react";
import "@cloudscape-design/global-styles/index.css";
import { AppShell } from "@/components/app-shell";

export const metadata: Metadata = {
  title: "Work Orders",
  description: "Fiber repair and install work order tracking",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body>
        {/* Cloudscape reads Date.now() while rendering, so the shell renders per request. */}
        <Suspense>
          <AppShell>{children}</AppShell>
        </Suspense>
      </body>
    </html>
  );
}
