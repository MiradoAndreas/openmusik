import { database } from "./song-db";

// A concurrent save renews expires_at under the same row lock.
// Claimed rows reject new references until storage deletion succeeds.
export async function claimUnusedAudio(owner?: string) {
  const sql = database();
  return sql`
    WITH expired AS (
      SELECT owner_id, id, expires_at FROM studio_audio
      WHERE expires_at <= now() ${owner ? sql`AND owner_id = ${owner}` : sql``}
    ), referenced AS MATERIALIZED (
      SELECT owner_id, studio_imports(document) AS id
      FROM studio_projects WHERE owner_id IN (SELECT owner_id FROM expired)
    ), candidates AS (
      SELECT e.owner_id, e.id FROM expired e
      WHERE NOT EXISTS (
        SELECT 1 FROM referenced r WHERE r.owner_id = e.owner_id AND r.id = e.id
      )
      ORDER BY e.expires_at LIMIT 500
    )
    UPDATE studio_audio a SET deleting = true FROM candidates c
    WHERE a.owner_id = c.owner_id AND a.id = c.id AND a.expires_at <= now()
    RETURNING a.owner_id, a.id`;
}
