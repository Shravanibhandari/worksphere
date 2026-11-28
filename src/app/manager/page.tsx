import { PageHeader, SampleStats } from "@/components/PageParts";

export const metadata = { title: "Delivery overview" };

export default function ManagerHome() {
  return (
    <>
      <PageHeader title="Delivery overview" intro="Track milestones and find work that is falling behind." />
      <SampleStats
        items={[
          { label: "Projects you manage", value: "4" },
          { label: "Tasks due this week", value: "17" },
          { label: "Overdue tasks", value: "3" },
        ]}
      />
    </>
  );
}
