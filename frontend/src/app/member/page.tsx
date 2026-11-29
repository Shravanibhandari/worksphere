import { PageHeader, SampleStats } from "@/components/PageParts";

export const metadata = { title: "Your work" };

export default function MemberHome() {
  return (
    <>
      <PageHeader title="Your work" intro="Everything assigned to you, in one place." />
      <SampleStats
        items={[
          { label: "Tasks assigned to you", value: "6" },
          { label: "Due today", value: "2" },
          { label: "Unread comments", value: "5" },
        ]}
      />
    </>
  );
}
