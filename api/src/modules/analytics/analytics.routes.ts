import { Router } from "express";
import { pool } from "../../db/pool.js";
import { authenticate, type Actor } from "../../middleware/auth.js";
import { AppError } from "../../middleware/errors.js";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const analyticsRouter = Router();
analyticsRouter.use(authenticate);

/** Latest snapshot per project, always scoped to the caller's organization. */
analyticsRouter.get("/projects", async (req, res, next) => {
  try {
    const { projectId } = req.query;
    if (projectId !== undefined && (typeof projectId !== "string" || !UUID.test(projectId))) {
      throw new AppError(400, "VALIDATION", "Invalid projectId");
    }
    const { organizationId } = res.locals.actor as Actor;
    const r = await pool.query(
      `SELECT DISTINCT ON (project_id)
              project_id, to_char(snapshot_date,'YYYY-MM-DD') AS snapshot_date,
              total_tasks, open_tasks, overdue_tasks, status_counts, computed_at
         FROM project_analytics
        WHERE organization_id = $1 AND ($2::uuid IS NULL OR project_id = $2)
        ORDER BY project_id, project_analytics.snapshot_date DESC`,
      [organizationId, projectId ?? null],
    );
    res.json({ items: r.rows });
  } catch (e) {
    next(e);
  }
});
