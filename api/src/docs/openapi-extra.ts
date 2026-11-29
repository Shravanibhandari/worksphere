export const extraPaths = {
  "/tasks": {
    get: {
      tags: ["Tasks"],
      summary: "List tasks",
      security: [{ bearerAuth: [] }],
      parameters: [
        { in: "query", name: "page", schema: { type: "integer", default: 1 } },
        { in: "query", name: "pageSize", schema: { type: "integer", default: 20 } },
      ],
      responses: { "200": { description: "Paginated task list" }, "401": { description: "Unauthorized" } },
    },
    post: {
      tags: ["Tasks"],
      summary: "Create a task",
      security: [{ bearerAuth: [] }],
      requestBody: {
        required: true,
        content: { "application/json": { schema: {
          type: "object",
          required: ["projectId", "title"],
          properties: {
            projectId: { type: "string", format: "uuid" },
            title: { type: "string", minLength: 1, maxLength: 200 },
            description: { type: "string", maxLength: 5000 },
            priority: { type: "string", enum: ["low", "medium", "high", "urgent"] },
            assigneeId: { type: "string", format: "uuid" },
          },
        } } },
      },
      responses: { "201": { description: "Task created" }, "400": { description: "Invalid input" }, "401": { description: "Unauthorized" } },
    },
  },
  "/tasks/{id}": {
    parameters: [{ in: "path", name: "id", required: true, schema: { type: "string", format: "uuid" } }],
    get: {
      tags: ["Tasks"], summary: "Get a task", security: [{ bearerAuth: [] }],
      responses: { "200": { description: "Task details" }, "404": { description: "Task not found" } },
    },
    patch: {
      tags: ["Tasks"], summary: "Update a task", security: [{ bearerAuth: [] }],
      requestBody: { required: true, content: { "application/json": { schema: {
        type: "object", required: ["version"],
        properties: {
          version: { type: "integer", minimum: 1 },
          title: { type: "string", minLength: 1, maxLength: 200 },
          status: { type: "string", enum: ["todo", "in_progress", "in_review", "done", "cancelled"] },
          priority: { type: "string", enum: ["low", "medium", "high", "urgent"] },
        },
      } } } },
      responses: { "200": { description: "Task updated" }, "400": { description: "Invalid input" }, "404": { description: "Task not found" } },
    },
  },
  "/tasks/{id}/activity": {
    get: {
      tags: ["Tasks"], summary: "Get task activity", security: [{ bearerAuth: [] }],
      parameters: [{ in: "path", name: "id", required: true, schema: { type: "string", format: "uuid" } }],
      responses: { "200": { description: "Task activity items" } },
    },
  },
  "/projects": {
    get: {
      tags: ["Projects"], summary: "List projects", security: [{ bearerAuth: [] }],
      responses: { "200": { description: "Paginated project list" } },
    },
    post: {
      tags: ["Projects"], summary: "Create a project", security: [{ bearerAuth: [] }],
      requestBody: { required: true, content: { "application/json": { schema: {
        type: "object", required: ["name"],
        properties: {
          name: { type: "string", minLength: 1, maxLength: 160 },
          description: { type: "string", maxLength: 5000 },
          teamId: { type: "string", format: "uuid" },
        },
      } } } },
      responses: { "201": { description: "Project created" }, "400": { description: "Invalid input" } },
    },
  },
  "/projects/{id}": {
    parameters: [{ in: "path", name: "id", required: true, schema: { type: "string", format: "uuid" } }],
    get: {
      tags: ["Projects"], summary: "Get a project", security: [{ bearerAuth: [] }],
      responses: { "200": { description: "Project details" }, "404": { description: "Project not found" } },
    },
    patch: {
      tags: ["Projects"], summary: "Update a project", security: [{ bearerAuth: [] }],
      requestBody: { required: true, content: { "application/json": { schema: {
        type: "object",
        properties: {
          name: { type: "string", minLength: 1, maxLength: 160 },
          description: { type: "string", maxLength: 5000 },
          status: { type: "string", enum: ["planned", "active", "on_hold", "completed", "archived"] },
        },
      } } } },
      responses: { "200": { description: "Project updated" }, "400": { description: "Invalid input" } },
    },
  },
  "/projects/{id}/milestones": {
    parameters: [{ in: "path", name: "id", required: true, schema: { type: "string", format: "uuid" } }],
    get: {
      tags: ["Milestones"], summary: "List project milestones", security: [{ bearerAuth: [] }],
      responses: { "200": { description: "Paginated milestones" } },
    },
    post: {
      tags: ["Milestones"], summary: "Create a milestone", security: [{ bearerAuth: [] }],
      requestBody: { required: true, content: { "application/json": { schema: {
        type: "object", required: ["title"],
        properties: {
          title: { type: "string", minLength: 1, maxLength: 160 },
          dueDate: { type: "string", format: "date" },
        },
      } } } },
      responses: { "201": { description: "Milestone created" }, "400": { description: "Invalid input" } },
    },
  },
  "/teams": {
    get: {
      tags: ["Teams"], summary: "List teams", security: [{ bearerAuth: [] }],
      responses: { "200": { description: "Paginated teams" } },
    },
    post: {
      tags: ["Teams"], summary: "Create a team", security: [{ bearerAuth: [] }],
      requestBody: { required: true, content: { "application/json": { schema: {
        type: "object", required: ["name"],
        properties: { name: { type: "string", minLength: 1, maxLength: 120 } },
      } } } },
      responses: { "201": { description: "Team created" }, "400": { description: "Invalid input" } },
    },
  },
  "/teams/{id}/members": {
    parameters: [{ in: "path", name: "id", required: true, schema: { type: "string", format: "uuid" } }],
    get: {
      tags: ["Teams"], summary: "List team members", security: [{ bearerAuth: [] }],
      responses: { "200": { description: "Paginated team members" } },
    },
    post: {
      tags: ["Teams"], summary: "Add a team member", security: [{ bearerAuth: [] }],
      requestBody: { required: true, content: { "application/json": { schema: {
        type: "object", required: ["userId"],
        properties: { userId: { type: "string", format: "uuid" } },
      } } } },
      responses: { "201": { description: "Member added" }, "400": { description: "Invalid input" } },
    },
  },
} as const;
