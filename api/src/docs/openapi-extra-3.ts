export const extraPaths3 = {
  "/tasks/{id}/attachments": {
    parameters: [{ in: "path", name: "id", required: true, schema: { type: "string", format: "uuid" } }],
    get: {
      tags: ["Attachments"], summary: "List task attachments",
      security: [{ bearerAuth: [] }],
      responses: { "200": { description: "Task attachments" } },
    },
    post: {
      tags: ["Attachments"], summary: "Upload a task attachment",
      security: [{ bearerAuth: [] }],
      parameters: [{
        in: "header", name: "X-File-Name", required: true,
        schema: { type: "string", minLength: 1, maxLength: 255 },
      }],
      requestBody: {
        required: true,
        content: {
          "image/png": { schema: { type: "string", format: "binary" } },
          "image/jpeg": { schema: { type: "string", format: "binary" } },
          "application/pdf": { schema: { type: "string", format: "binary" } },
          "text/plain": { schema: { type: "string", format: "binary" } },
        },
      },
      responses: {
        "201": { description: "Attachment uploaded" },
        "413": { description: "File too large" },
        "415": { description: "Unsupported file type" },
      },
    },
  },
  "/tasks/{id}/attachments/{attachmentId}": {
    get: {
      tags: ["Attachments"], summary: "Download a task attachment",
      security: [{ bearerAuth: [] }],
      parameters: [
        { in: "path", name: "id", required: true, schema: { type: "string", format: "uuid" } },
        { in: "path", name: "attachmentId", required: true, schema: { type: "string", format: "uuid" } },
      ],
      responses: {
        "200": { description: "Attachment binary content" },
        "404": { description: "Attachment not found" },
      },
    },
  },
  "/webhooks/calendar": {
    post: {
      tags: ["Webhooks"], summary: "Receive calendar event updates",
      parameters: [{
        in: "header", name: "X-Webhook-Signature", required: true,
        schema: { type: "string" },
      }],
      requestBody: {
        required: true,
        content: { "application/json": { schema: {
          type: "object",
          required: ["id", "type", "data"],
          properties: {
            id: { type: "string", minLength: 1, maxLength: 100 },
            type: { type: "string", enum: ["calendar.event.updated"] },
            data: {
              type: "object",
              required: ["organizationId", "taskId", "dueDate"],
              properties: {
                organizationId: { type: "string", format: "uuid" },
                taskId: { type: "string", format: "uuid" },
                dueDate: { type: "string", format: "date" },
              },
            },
          },
        } } },
      },
      responses: {
        "200": { description: "Webhook received" },
        "400": { description: "Invalid payload" },
        "401": { description: "Invalid signature" },
        "503": { description: "Webhook configuration unavailable" },
      },
    },
  },
  "/events": {
    get: {
      tags: ["Events"], summary: "Subscribe to organization events",
      description: "Server-Sent Events stream. Send the bearer token in the Authorization header.",
      security: [{ bearerAuth: [] }],
      responses: {
        "200": {
          description: "Server-Sent Events stream",
          content: { "text/event-stream": { schema: { type: "string" } } },
        },
        "401": { description: "Unauthorized" },
        "403": { description: "Organization access required" },
        "429": { description: "Stream limit reached" },
      },
    },
  },
} as const;
