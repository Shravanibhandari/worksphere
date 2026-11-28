import type { ReactNode } from "react";
import { DashboardShell } from "@/components/DashboardShell";
import { requireRole } from "@/lib/auth-server";

export default async function ManagerLayout({ children }: { children: ReactNode }) {
  const session = await requireRole("project_manager");
  return (
    <DashboardShell role="project_manager" userName={session.name}>
      {children}
    </DashboardShell>
  );
}
