import { EmptyState, PageHeader } from "@/components/PageParts";

export const metadata = { title: "Team" };

export default function TeamPage() {
  return (
    <>
      <PageHeader title="Team" intro="Invite people and choose what each person can do." />
      <EmptyState title="No team members to show yet">
        Invitations and role changes will appear here once the users module is built.
      </EmptyState>
    </>
  );
}
