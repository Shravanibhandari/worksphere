import { Router } from "express";
import { authenticate } from "../../middleware/auth.js";
import { validateBody } from "../../middleware/validate.js";
import { wrap, checkId } from "../../middleware/http.js";
import { organizationsController as c } from "./organizations.controller.js";
import { createOrganizationSchema, updateOrganizationSchema, updateRoleSchema } from "./organizations.schema.js";

export const organizationsRouter = Router();
organizationsRouter.use(authenticate);
organizationsRouter.post("/", validateBody(createOrganizationSchema), wrap(c.create));
organizationsRouter.get("/current", wrap(c.current));
organizationsRouter.patch("/current", validateBody(updateOrganizationSchema), wrap(c.rename));
organizationsRouter.get("/current/members", wrap(c.listMembers));
organizationsRouter.patch("/current/members/:id", checkId, validateBody(updateRoleSchema), wrap(c.changeRole));
organizationsRouter.delete("/current/members/:id", checkId, wrap(c.removeMember));
