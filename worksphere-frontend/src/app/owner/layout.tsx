import type { ReactNode } from "react";
import { DashboardShell } from "@/components/DashboardShell";
import { requireRole } from "@/lib/auth-server";

export default async function OwnerLayout({ children }: { children: ReactNode }) {
  const session = await requireRole("organization_owner");
  return (
    <DashboardShell role="organization_owner" userName={session.name}>
      {children}
    </DashboardShell>
  );
}
