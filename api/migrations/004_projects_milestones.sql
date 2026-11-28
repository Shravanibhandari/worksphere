CREATE TYPE project_status AS ENUM ('planned', 'active', 'on_hold', 'completed', 'archived');

CREATE TABLE projects (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  team_id         uuid,
  name            text NOT NULL CHECK (length(name) BETWEEN 1 AND 160),
  description     text,
  status          project_status NOT NULL DEFAULT 'planned',
  created_by      uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  deleted_at      timestamptz,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, id),
  FOREIGN KEY (organization_id, team_id) REFERENCES teams (organization_id, id)
);

CREATE INDEX projects_org_status_idx ON projects (organization_id, status) WHERE deleted_at IS NULL;

CREATE TABLE milestones (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  project_id      uuid NOT NULL,
  title           text NOT NULL CHECK (length(title) BETWEEN 1 AND 160),
  due_date        date,
  completed_at    timestamptz,
  created_at      timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, id),
  FOREIGN KEY (organization_id, project_id)
    REFERENCES projects (organization_id, id) ON DELETE CASCADE
);

CREATE INDEX milestones_project_idx ON milestones (project_id, due_date);