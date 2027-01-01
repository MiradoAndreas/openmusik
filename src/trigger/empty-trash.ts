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
