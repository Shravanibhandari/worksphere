import { extraPaths } from "./openapi-extra.js";
import { extraPaths2 } from "./openapi-extra-2.js";
import { extraPaths3 } from "./openapi-extra-3.js";
export const openApiDocument = {
  openapi: "3.0.3",
  info: {
    title: "WorkSphere API",
    version: "1.0.0",
    description: "REST API documentation for the WorkSphere platform.",
  },
  servers: [{ url: "/api/v1", description: "WorkSphere API" }],
  tags: [
    { name: "Health" },
    { name: "Authentication" },
    { name: "Tasks" },
    { name: "Projects" },
    { name: "Teams" },
    { name: "Organizations" },
    { name: "Invitations" },
    { name: "Comments" },
    { name: "Milestones" },
    { name: "Notifications" },
    { name: "Activity" },
    { name: "Analytics" },
    { name: "Attachments" },
    { name: "Webhooks" },
    { name: "Events" },
  ],
  components: {
    securitySchemes: {
      bearerAuth: {
        type: "http",
        scheme: "bearer",
        bearerFormat: "JWT",
      },
    },
    schemas: {
      Session: {
        type: "object",
        required: ["accessToken", "refreshToken", "tokenType", "expiresIn"],
        properties: {
          accessToken: { type: "string" },
          refreshToken: { type: "string" },
          tokenType: { type: "string", example: "Bearer" },
          expiresIn: { type: "string", example: "15m" },
        },
      },
      Error: {
        type: "object",
        properties: {
          error: { type: "string", example: "VALIDATION_ERROR" },
          message: { type: "string" },
        },
      },
    },
  },
  paths: {
    "/health": {
      get: {
        tags: ["Health"],
        summary: "Check API health",
        responses: {
          "200": {
            description: "API is healthy",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: { status: { type: "string", example: "ok" } },
                },
              },
            },
          },
        },
      },
    },
    "/auth/login": {
      post: {
        tags: ["Authentication"],
        summary: "Log in and create a session",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["email", "password"],
                properties: {
                  email: { type: "string", format: "email", maxLength: 254 },
                  password: { type: "string", minLength: 1, maxLength: 200 },
                  organizationId: { type: "string", format: "uuid" },
                },
              },
            },
          },
        },
        responses: {
          "200": {
            description: "Session created",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/Session" },
              },
            },
          },
          "400": { description: "Invalid request body" },
          "401": { description: "Invalid email or password" },
          "403": { description: "Organization membership required" },
        },
      },
    },
    "/auth/refresh": {
      post: {
        tags: ["Authentication"],
        summary: "Rotate a refresh token",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["refreshToken"],
                properties: {
                  refreshToken: { type: "string", minLength: 20, maxLength: 200 },
                },
              },
            },
          },
        },
        responses: {
          "200": {
            description: "New session tokens",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/Session" },
              },
            },
          },
          "400": { description: "Invalid request body" },
          "401": { description: "Invalid or reused refresh token" },
        },
      },
    },
    "/auth/logout": {
      post: {
        tags: ["Authentication"],
        summary: "Log out using a refresh token",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["refreshToken"],
                properties: {
                  refreshToken: { type: "string", minLength: 20, maxLength: 200 },
                },
              },
            },
          },
        },
        responses: {
          "204": { description: "Session revoked" },
          "400": { description: "Invalid request body" },
        },
      },
    },
    "/auth/logout-all": {
      post: {
        tags: ["Authentication"],
        summary: "Log out all sessions for the current user",
        security: [{ bearerAuth: [] }],
        responses: {
          "204": { description: "All sessions revoked" },
          "401": { description: "Authentication required" },
        },
      },
    },
    "/auth/me": {
      get: {
        tags: ["Authentication"],
        summary: "Get the current authenticated actor",
        security: [{ bearerAuth: [] }],
        responses: {
          "200": {
            description: "Current actor",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: { actor: { type: "object" } },
                },
              },
            },
          },
          "401": { description: "Authentication required" },
        },
      },
    },
    ...extraPaths,
    ...extraPaths2,
    ...extraPaths3,
  },
} as const;
