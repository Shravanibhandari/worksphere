import { cookies } from "next/headers";
import { EmptyState, PageHeader, SampleStats } from "@/components/PageParts";

export const metadata = { title: "Platform overview" };

type AdminStats = {
  organizations: number;
  users: number;
  failedJobs: number;
};

async function getAdminStats(): Promise<AdminStats | null> {
  const token = cookies().get("ws_access_token")?.value;
  if (!token) return null;

  try {
    const baseUrl = process.env.API_BASE_URL ?? "http://localhost:4001/api/v1";
    const response = await fetch(`${baseUrl}/admin/stats`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    });

    if (!response.ok) return null;

    const result = await response.json();
    return result.data as AdminStats;
  } catch {
    return null;
  }
}

export default async function AdminHome() {
  const stats = await getAdminStats();

  return (
    <>
      <PageHeader
        title="Platform overview"
        intro="Watch every organization on WorkSphere and spot problems early."
      />

      <SampleStats
        items={[
          { label: "Organizations", value: stats ? String(stats.organizations) : "—" },
          { label: "Total users", value: stats ? String(stats.users) : "—" },
          { label: "Failed background jobs", value: stats ? String(stats.failedJobs) : "—" },
        ]}
      />

      {!stats && (
        <EmptyState title="Live statistics unavailable">
          Please sign in again or check that the API is running.
        </EmptyState>
      )}
    </>
  );
}
