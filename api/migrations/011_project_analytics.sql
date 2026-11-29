-- One snapshot per project per day. The primary key makes the analytics job idempotent.
CREATE TABLE project_analytics (
  project_id      uuid NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  snapshot_date   date NOT NULL DEFAULT current_date,
  total_tasks     integer NOT NULL,
  open_tasks      integer NOT NULL,
  overdue_tasks   integer NOT NULL,
  status_counts   jsonb NOT NULL,
  computed_at     timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (project_id, snapshot_date)
);
CREATE INDEX project_analytics_org_idx ON project_analytics (organization_id, snapshot_date DESC);
