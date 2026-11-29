-- Close tenant and project integrity gaps found while reviewing the model.

-- A team member must belong to the same organization.
ALTER TABLE team_members
  ADD CONSTRAINT team_members_membership_fk
  FOREIGN KEY (organization_id, user_id)
  REFERENCES memberships (organization_id, user_id) ON DELETE CASCADE;

-- A task assignee must belong to the same organization.
ALTER TABLE tasks
  ADD CONSTRAINT tasks_assignee_membership_fk
  FOREIGN KEY (organization_id, assignee_id)
  REFERENCES memberships (organization_id, user_id) ON DELETE SET NULL (assignee_id);

-- A task's milestone and parent task must belong to the same project.
ALTER TABLE milestones
  ADD CONSTRAINT milestones_org_project_id_key UNIQUE (organization_id, project_id, id);

ALTER TABLE tasks
  ADD CONSTRAINT tasks_org_project_id_key UNIQUE (organization_id, project_id, id);

ALTER TABLE tasks
  ADD CONSTRAINT tasks_milestone_same_project_fk
  FOREIGN KEY (organization_id, project_id, milestone_id)
  REFERENCES milestones (organization_id, project_id, id);

ALTER TABLE tasks
  ADD CONSTRAINT tasks_parent_same_project_fk
  FOREIGN KEY (organization_id, project_id, parent_task_id)
  REFERENCES tasks (organization_id, project_id, id);
