CREATE TABLE comments (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  task_id         uuid NOT NULL,
  author_id       uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  body            text NOT NULL CHECK (length(body) BETWEEN 1 AND 5000),
  deleted_at      timestamptz,
  created_at      timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (organization_id, task_id)
    REFERENCES tasks (organization_id, id) ON DELETE CASCADE
);

CREATE INDEX comments_task_idx ON comments (task_id, created_at);

CREATE TABLE attachments (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  task_id         uuid NOT NULL,
  uploaded_by     uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  storage_key     text NOT NULL UNIQUE,
  file_name       text NOT NULL CHECK (length(file_name) BETWEEN 1 AND 255),
  content_type    text NOT NULL,
  size_bytes      bigint NOT NULL CHECK (size_bytes > 0 AND size_bytes <= 26214400),
  created_at      timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (organization_id, task_id)
    REFERENCES tasks (organization_id, id) ON DELETE CASCADE
);

CREATE INDEX attachments_task_idx ON attachments (task_id);