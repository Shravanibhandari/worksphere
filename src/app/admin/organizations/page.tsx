import { EmptyState, PageHeader } from "@/components/PageParts";

export const metadata = { title: "Organizations" };

export default function OrganizationsPage() {
  return (
    <>
      <PageHeader title="Organizations" intro="Create, suspend and review the organizations on the platform." />
      <EmptyState title="No organizations to show yet">
        This list will load from the Express API once the organizations module is built.
      </EmptyState>
    </>
  );
}
