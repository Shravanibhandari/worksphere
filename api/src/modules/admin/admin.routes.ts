import { Router } from "express";
import { pool } from "../../db/pool.js";
import { authenticate, requireRole } from "../../middleware/auth.js";

export const adminRouter = Router();

adminRouter.use(authenticate, requireRole("platform_admin"));

adminRouter.get("/stats", async (_req, res, next) => {
  try {
    const [organizations, users, failedJobs] = await Promise.all([
      pool.query("SELECT COUNT(*)::int AS total FROM organizations"),
      pool.query("SELECT COUNT(*)::int AS total FROM users"),
      pool.query(
        "SELECT COUNT(*)::int AS total FROM failed_jobs WHERE replayed_at IS NULL"
      ),
    ]);

    res.json({
      data: {
        organizations: organizations.rows[0].total,
        users: users.rows[0].total,
        failedJobs: failedJobs.rows[0].total,
      },
    });
  } catch (error) {
    next(error);
  }
});
