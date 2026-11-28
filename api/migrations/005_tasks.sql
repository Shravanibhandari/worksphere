CREATE TYPE task_status AS ENUM ('todo', 'in_progress', 'in_review', 'done', 'cancelled');
CREATE TYPE task_priority AS ENUM ('low', 'medium', 'high', 'urgent');

CREATE TABLE tasks (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  project_id      uuid NOT NULL,
  milestone_id    uuid,
  parent_task_id  uuid,
  title           text NOT NULL CHECK (length(title) BETWEEN 1 AND 200),
  description     text,
  status          task_status NOT NULL DEFAULT 'todo',
  priority        task_priority NOT NULL DEFAULT 'medium',
  assignee_id     uuid REFERENCES users(id) ON DELETE SET NULL,
  due_date        date,
  version         integer NOT NULL DEFAULT 1 CHECK (version >= 1),
  created_by      uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  deleted_at      timestamptz,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, id),
  FOREIGN KEY (organization_id, project_id) REFERENCES projects (organization_id, id) ON DELETE CASCADE,
  FOREIGN KEY (organization_id, milestone_id) REFERENCES milestones (organization_id, id),
  FOREIGN KEY (organization_id, parent_task_id) REFERENCES tasks (organization_id, id),
  CHECK (parent_task_id IS NULL OR parent_task_id <> id)
);

CREATE INDEX tasks_project_status_idx ON tasks (organization_id, project_id, status) WHERE deleted_at IS NULL;
CREATE INDEX tasks_assignee_due_idx ON tasks (assignee_id, due_date) WHERE deleted_at IS NULL;