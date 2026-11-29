import swaggerUi from "swagger-ui-express";
import { openApiDocument } from "./docs/openapi.js";
import { analyticsRouter } from "./modules/analytics/analytics.routes.js";
import { adminRouter } from "./modules/admin/admin.routes.js";
import express from "express";
import { attachmentsRouter } from "./modules/attachments/attachments.routes.js";
import { webhooksRouter } from "./modules/webhooks/webhooks.routes.js";
import helmet from "helmet";
import { requestId } from "./middleware/requestId.js";
import { errorHandler, notFound } from "./middleware/errors.js";
import { tasksRouter } from "./modules/tasks/tasks.routes.js";
import { projectsRouter } from "./modules/projects/projects.routes.js";
import { milestonesRouter } from "./modules/milestones/milestones.routes.js";
import { activityRouter } from "./modules/activity/activity.routes.js";
import { organizationsRouter } from "./modules/organizations/organizations.routes.js";
import { commentsRouter } from "./modules/comments/comments.routes.js";
import { invitationsRouter } from "./modules/invitations/invitations.routes.js";
import { teamsRouter } from "./modules/teams/teams.routes.js";
import { authRouter } from "./modules/auth/auth.routes.js";
import { notificationsRouter } from "./modules/notifications/notifications.routes.js";
import { eventsRouter } from "./realtime/events.routes.js";

export const app = express();
app.use(helmet());
app.use(requestId);
// Before express.json: signature verification needs the raw body.
app.use("/api/v1/webhooks", webhooksRouter);
app.use(express.json({ limit: "100kb" }));

app.get("/health", (_req, res) => {
  res.json({ status: "ok" });
});

app.use("/api/v1/auth", authRouter);
app.use("/api/v1/tasks", tasksRouter);
app.use("/api/v1/projects", projectsRouter);
app.use("/api/v1/projects/:id/milestones", milestonesRouter);
app.use("/api/v1/teams", teamsRouter);
app.use("/api/v1/invitations", invitationsRouter);
app.use("/api/v1/tasks/:id/comments", commentsRouter);
app.use("/api/v1/organizations", organizationsRouter);
app.use("/api/v1/activity", activityRouter);
app.use("/api/v1/notifications", notificationsRouter);
app.use("/api/v1/events", eventsRouter);
app.use("/api/v1/analytics", analyticsRouter);
app.use("/api/v1/admin", adminRouter);
app.use("/api/v1/tasks/:id/attachments", attachmentsRouter);
app.use("/api/docs", swaggerUi.serve, swaggerUi.setup(openApiDocument));
app.get("/api/openapi.json", (_req, res) => res.json(openApiDocument));
app.use(notFound);
app.use(errorHandler);


