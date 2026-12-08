"use client";

import AppLayout from "@cloudscape-design/components/app-layout";
import TopNavigation from "@cloudscape-design/components/top-navigation";

export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <>
      <div id="top-nav" style={{ position: "sticky", top: 0, zIndex: 1002 }}>
        <TopNavigation identity={{ href: "/", title: "Fiber Work Orders" }} />
      </div>
      <AppLayout
        headerSelector="#top-nav"
        navigationHide
        toolsHide
        contentType="table"
        content={children}
      />
    </>
  );
}
