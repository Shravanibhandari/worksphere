export async function audit(
  db: { query: (...a: any[]) => Promise<any> },
  org: string,
  actor: string,
  entityType: string,
  entityId: string,
  action: string,
  changes: unknown,
  requestId?: string,
) {
  await db.query(
    `INSERT INTO audit_events (organization_id, actor_id, entity_type, entity_id, action, changes, request_id)
     VALUES ($1,$2,$3,$4,$5,$6,$7)`,
    [org, actor, entityType, entityId, action, JSON.stringify(changes), requestId ?? null],
  );
}