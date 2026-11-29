import { Router } from "express";
import { authenticate } from "../../middleware/auth.js";
import { validateBody } from "../../middleware/validate.js";
import { wrap, checkId } from "../../middleware/http.js";
import { teamsController as c } from "./teams.controller.js";
import { createTeamSchema, addMemberSchema } from "./teams.schema.js";

export const teamsRouter = Router();
teamsRouter.use(authenticate);
teamsRouter.get("/", wrap(c.list));
teamsRouter.post("/", validateBody(createTeamSchema), wrap(c.create));
teamsRouter.get("/:id/members", checkId, wrap(c.listMembers));
teamsRouter.post("/:id/members", checkId, validateBody(addMemberSchema), wrap(c.addMember));
