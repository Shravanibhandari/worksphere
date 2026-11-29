import { pool } from "../db/pool.js";

/**
 * Recomputes today's task summary for every project.
 * One atomic upsert: safe to retry, to run twice, or to run on two workers at once.
 */
export async function processProjectAnalytics() {
  const r = await pool.query(
    `WITH per_status AS (
       SELECT p.id AS project_id, p.organization_id, t.status::text AS status,
              count(t.id) AS n,
              count(t.id) FILTER (WHERE t.status IN ('todo','in_progress','in_review')) AS open,
              count(t.id) FILTER (WHERE t.status IN ('todo','in_progress','in_review')
                                    AND t.due_date < current_date) AS overdue
         FROM projects p
         LEFT JOIN tasks t ON t.project_id = p.id
                          AND t.organization_id = p.organization_id
                          AND t.deleted_at IS NULL
        GROUP BY p.id, p.organization_id, t.status
     )
     INSERT INTO project_analytics
       (project_id, organization_id, total_tasks, open_tasks, overdue_tasks, status_counts)
     SELECT project_id, organization_id, sum(n), sum(open), sum(overdue),
            COALESCE(jsonb_object_agg(status, n) FILTER (WHERE status IS NOT NULL), '{}'::jsonb)
       FROM per_status
      GROUP BY project_id, organization_id
     ON CONFLICT (project_id, snapshot_date) DO UPDATE SET
       total_tasks = EXCLUDED.total_tasks,
       open_tasks = EXCLUDED.open_tasks,
       overdue_tasks = EXCLUDED.overdue_tasks,
       status_counts = EXCLUDED.status_counts,
       computed_at = now()`,
  );
  return { projects: r.rowCount ?? 0 };
}
