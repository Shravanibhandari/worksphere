export const extraPaths2 = {
  "/organizations": {
    post: {
      tags: ["Organizations"], summary: "Create an organization",
      security: [{ bearerAuth: [] }],
      requestBody: { required: true, content: { "application/json": { schema: {
        type: "object", required: ["name", "slug"],
        properties: {
          name: { type: "string", minLength: 1, maxLength: 120 },
          slug: { type: "string", pattern: "^[a-z0-9-]{2,60}$" },
        },
      } } } },
      responses: { "201": { description: "Organization created" }, "400": { description: "Invalid input" } },
    },
  },
  "/organizations/current": {
    get: {
      tags: ["Organizations"], summary: "Get current organization",
      security: [{ bearerAuth: [] }],
      responses: { "200": { description: "Current organization" } },
    },
    patch: {
      tags: ["Organizations"], summary: "Rename current organization",
      security: [{ bearerAuth: [] }],
      requestBody: { required: true, content: { "application/json": { schema: {
        type: "object", required: ["name"],
        properties: { name: { type: "string", minLength: 1, maxLength: 120 } },
      } } } },
      responses: { "200": { description: "Organization updated" }, "400": { description: "Invalid input" } },
    },
  },
  "/organizations/current/members": {
    get: {
      tags: ["Organizations"], summary: "List organization members",
      security: [{ bearerAuth: [] }],
      responses: { "200": { description: "Paginated organization members" } },
    },
  },
  "/organizations/current/members/{id}": {
    parameters: [{ in: "path", name: "id", required: true, schema: { type: "string", format: "uuid" } }],
    patch: {
      tags: ["Organizations"], summary: "Change organization member role",
      security: [{ bearerAuth: [] }],
      requestBody: { required: true, content: { "application/json": { schema: {
        type: "object", required: ["role"],
        properties: { role: { type: "string", enum: ["owner", "manager", "member", "auditor"] } },
      } } } },
      responses: { "200": { description: "Member role updated" }, "400": { description: "Invalid input" } },
    },
    delete: {
      tags: ["Organizations"], summary: "Remove organization member",
      security: [{ bearerAuth: [] }],
      responses: { "204": { description: "Member removed" } },
    },
  },
  "/invitations": {
    get: {
      tags: ["Invitations"], summary: "List invitations",
      security: [{ bearerAuth: [] }],
      responses: { "200": { description: "Paginated invitations" } },
    },
    post: {
      tags: ["Invitations"], summary: "Create an invitation",
      security: [{ bearerAuth: [] }],
      requestBody: { required: true, content: { "application/json": { schema: {
        type: "object", required: ["email", "role"],
        properties: {
          email: { type: "string", format: "email", maxLength: 254 },
          role: { type: "string", enum: ["owner", "manager", "member", "auditor"] },
        },
      } } } },
      responses: { "201": { description: "Invitation created" }, "400": { description: "Invalid input" } },
    },
  },
  "/invitations/accept": {
    post: {
      tags: ["Invitations"], summary: "Accept an invitation",
      security: [{ bearerAuth: [] }],
      requestBody: { required: true, content: { "application/json": { schema: {
        type: "object", required: ["token"],
        properties: { token: { type: "string", minLength: 20, maxLength: 200 } },
      } } } },
      responses: { "200": { description: "Invitation accepted" }, "400": { description: "Invalid input" } },
    },
  },
  "/invitations/{id}/revoke": {
    post: {
      tags: ["Invitations"], summary: "Revoke an invitation",
      security: [{ bearerAuth: [] }],
      parameters: [{ in: "path", name: "id", required: true, schema: { type: "string", format: "uuid" } }],
      responses: { "200": { description: "Invitation revoked" } },
    },
  },
  "/tasks/{id}/comments": {
    parameters: [{ in: "path", name: "id", required: true, schema: { type: "string", format: "uuid" } }],
    get: {
      tags: ["Comments"], summary: "List task comments",
      security: [{ bearerAuth: [] }],
      responses: { "200": { description: "Paginated task comments" } },
    },
    post: {
      tags: ["Comments"], summary: "Add a task comment",
      security: [{ bearerAuth: [] }],
      requestBody: { required: true, content: { "application/json": { schema: {
        type: "object", required: ["body"],
        properties: { body: { type: "string", minLength: 1, maxLength: 5000 } },
      } } } },
      responses: { "201": { description: "Comment created" }, "400": { description: "Invalid input" } },
    },
  },
  "/tasks/{id}/comments/{commentId}": {
    delete: {
      tags: ["Comments"], summary: "Delete a task comment",
      security: [{ bearerAuth: [] }],
      parameters: [
        { in: "path", name: "id", required: true, schema: { type: "string", format: "uuid" } },
        { in: "path", name: "commentId", required: true, schema: { type: "string", format: "uuid" } },
      ],
      responses: { "204": { description: "Comment deleted" }, "404": { description: "Comment not found" } },
    },
  },
  "/notifications": {
    get: {
      tags: ["Notifications"], summary: "List notifications",
      security: [{ bearerAuth: [] }],
      responses: { "200": { description: "Paginated notifications" } },
    },
  },
  "/notifications/{id}/read": {
    post: {
      tags: ["Notifications"], summary: "Mark a notification as read",
      security: [{ bearerAuth: [] }],
      parameters: [{ in: "path", name: "id", required: true, schema: { type: "string", format: "uuid" } }],
      responses: { "200": { description: "Notification marked as read" }, "400": { description: "Invalid ID" } },
    },
  },
  "/activity": {
    get: {
      tags: ["Activity"], summary: "List organization activity",
      security: [{ bearerAuth: [] }],
      responses: { "200": { description: "Activity feed" }, "401": { description: "Unauthorized" } },
    },
  },
  "/analytics/projects": {
    get: {
      tags: ["Analytics"], summary: "Get latest project analytics snapshots",
      security: [{ bearerAuth: [] }],
      parameters: [{ in: "query", name: "projectId", required: false, schema: { type: "string", format: "uuid" } }],
      responses: { "200": { description: "Project analytics snapshots" }, "400": { description: "Invalid project ID" } },
    },
  },
} as const;
