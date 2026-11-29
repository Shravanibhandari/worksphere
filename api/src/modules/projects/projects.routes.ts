import { Router } from "express";
import { authenticate } from "../../middleware/auth.js";
import { validateBody } from "../../middleware/validate.js";
import { wrap, checkId } from "../../middleware/http.js";
import { projectsController as c } from "./projects.controller.js";
import { createProjectSchema, updateProjectSchema } from "./projects.schema.js";

export const projectsRouter = Router();
projectsRouter.use(authenticate);
projectsRouter.get("/", wrap(c.list));
projectsRouter.post("/", validateBody(createProjectSchema), wrap(c.create));
projectsRouter.get("/:id", checkId, wrap(c.get));
projectsRouter.patch("/:id", checkId, validateBody(updateProjectSchema), wrap(c.update));