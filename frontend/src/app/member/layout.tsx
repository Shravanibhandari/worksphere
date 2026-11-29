import type { ReactNode } from "react";
import { DashboardShell } from "@/components/DashboardShell";
import { requireRole } from "@/lib/auth-server";

export default async function MemberLayout({ children }: { children: ReactNode }) {
  const session = await requireRole("team_member");
  return (
    <DashboardShell role="team_member" userName={session.name}>
      {children}
    </DashboardShell>
  );
}
