import { claimUnusedAudio } from "@/lib/studio-audio";
import { schedules } from "@trigger.dev/sdk";
import { database } from "@/lib/song-db";
import { songStorage } from "@/lib/song-storage";
export const emptyTrash = schedules.task({
  id: "empty-expired-trash",
  cron: "15 2 * * *",
  run: async () => {
    const sql = database(),
      storage = songStorage();
    const rows =
      await sql`SELECT id FROM songs WHERE trashed AND removed_at<=now()-interval '30 days' ORDER BY removed_at LIMIT 500`;
    for (const row of rows) {
      await storage.remove(row.id);
      await sql`SELECT public.purge_expired_song(${row.id})`;
    }
    return { removed: rows.length };
  },
});

// Claim before contacting storage. A failed delete stays claimed for retry.
// Concurrent saves renew expires_at under the same row lock.
export const emptyStudioAudio = schedules.task({
  id: "empty-unused-studio-audio",
  cron: "45 2 * * *",
  queue: { concurrencyLimit: 1 },
  run: async () => {
    const sql = database();
    const expired = await claimUnusedAudio();
    for (const { owner_id, id } of expired) {
      await songStorage(owner_id).remove(id);
      await sql`DELETE FROM studio_audio WHERE owner_id=${owner_id} AND id=${id} AND deleting`;
    }
    return { removed: expired.length };
  },
});
