import { PageHeader, SampleStats } from "@/components/PageParts";

export const metadata = { title: "Organization overview" };

export default function OwnerHome() {
  return (
    <>
      <PageHeader title="Organization overview" intro="See how your teams and projects are doing at a glance." />
      <SampleStats
        items={[
          { label: "Teams", value: "5" },
          { label: "Open projects", value: "12" },
          { label: "Pending invitations", value: "3" },
        ]}
      />
    </>
  );
}
