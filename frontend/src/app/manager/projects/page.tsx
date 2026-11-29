import { EmptyState, PageHeader } from "@/components/PageParts";

export const metadata = { title: "Projects" };

export default function ProjectsPage() {
  return (
    <>
      <PageHeader title="Projects" intro="Plan projects, set milestones and assign work." />
      <EmptyState title="No projects to show yet">
        Your projects will appear here once the projects module is built.
      </EmptyState>
    </>
  );
}
