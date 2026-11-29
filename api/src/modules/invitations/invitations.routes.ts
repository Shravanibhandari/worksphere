import { Router } from "express";
import { authenticate } from "../../middleware/auth.js";
import { validateBody } from "../../middleware/validate.js";
import { wrap, checkId } from "../../middleware/http.js";
import { invitationsController as c } from "./invitations.controller.js";
import { createInvitationSchema, acceptInvitationSchema } from "./invitations.schema.js";

export const invitationsRouter = Router();
invitationsRouter.use(authenticate);
invitationsRouter.get("/", wrap(c.list));
invitationsRouter.post("/", validateBody(createInvitationSchema), wrap(c.create));
invitationsRouter.post("/accept", validateBody(acceptInvitationSchema), wrap(c.accept));
invitationsRouter.post("/:id/revoke", checkId, wrap(c.revoke));
