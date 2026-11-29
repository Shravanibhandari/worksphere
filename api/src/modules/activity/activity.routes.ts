import { Router } from "express";
import { authenticate } from "../../middleware/auth.js";
import { wrap } from "../../middleware/http.js";
import { activityController as c } from "./activity.controller.js";

export const activityRouter = Router();
activityRouter.use(authenticate);
activityRouter.get("/", wrap(c.list));
