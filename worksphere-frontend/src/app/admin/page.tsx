import { PageHeader, SampleStats } from "@/components/PageParts";

export const metadata = { title: "Platform overview" };

export default function AdminHome() {
  return (
    <>
      <PageHeader title="Platform overview" intro="Watch every organization on WorkSphere and spot problems early." />
      <SampleStats
        items={[
          { label: "Organizations", value: "24" },
          { label: "Active users this week", value: "318" },
          { label: "Failed background jobs", value: "2" },
        ]}
      />
    </>
  );
}
