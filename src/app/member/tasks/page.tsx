import { EmptyState, PageHeader } from "@/components/PageParts";

export const metadata = { title: "My tasks" };

export default function MyTasksPage() {
  return (
    <>
      <PageHeader title="My tasks" intro="Update progress, comment and attach files." />
      <EmptyState title="No tasks to show yet">
        Tasks assigned to you will appear here once the tasks module is built.
      </EmptyState>
    </>
  );
}
