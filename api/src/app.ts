import { invitationsRouter } from "./modules/invitations/invitations.routes.js";
import { teamsRouter } from "./modules/teams/teams.routes.js";
﻿import express from "express";
import helmet from "helmet";
import { requestId } from "./middleware/requestId.js";
import { errorHandler, notFound } from "./middleware/errors.js";
import { tasksRouter } from "./modules/tasks/tasks.routes.js";
import { projectsRouter } from "./modules/projects/projects.routes.js";
import { milestonesRouter } from "./modules/milestones/milestones.routes.js";

export const app = express();
app.use(helmet());
app.use(requestId);
app.use(express.json({ limit: "100kb" }));

app.get("/health", (_req, res) => {
  res.json({ status: "ok" });
});

app.use("/api/v1/tasks", tasksRouter);
app.use("/api/v1/projects", projectsRouter);
app.use("/api/v1/projects/:id/milestones", milestonesRouter);
app.use("/api/v1/teams", teamsRouter);
app.use("/api/v1/invitations", invitationsRouter);
app.use(notFound);
app.use(errorHandler);