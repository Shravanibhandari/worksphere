# ER Diagram

```mermaid
erDiagram
  users ||--o{ memberships : has
  organizations ||--o{ memberships : has
  organizations ||--o{ teams : owns
  teams ||--o{ team_members : has
  users ||--o{ team_members : in
  organizations ||--o{ invitations : issues
  organizations ||--o{ projects : owns
  teams ||--o{ projects : "works on"
  projects ||--o{ milestones : has
  projects ||--o{ tasks : has
  milestones ||--o{ tasks : groups
  tasks ||--o{ tasks : "subtasks"
  users ||--o{ tasks : "assigned"
  tasks ||--o{ comments : has
  tasks ||--o{ attachments : has
  organizations ||--o{ audit_events : records
  users ||--o{ audit_events : "acts in"
  users ||--o{ refresh_tokens : holds
```

Every tenant-owned table carries `organization_id`, and child tables reference
parents through composite foreign keys `(organization_id, id)`.