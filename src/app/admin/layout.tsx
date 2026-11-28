import type { ReactNode } from "react";
import { DashboardShell } from "@/components/DashboardShell";
import { requireRole } from "@/lib/auth-server";

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const session = await requireRole("platform_admin");
  return (
    <DashboardShell role="platform_admin" userName={session.name}>
      {children}
    </DashboardShell>
  );
}
