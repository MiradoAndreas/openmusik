import { database } from "./song-db";
export async function shared(key: string) {
  const [song] =
    await database()`select id,name,downloads from songs where share_key::text=${key} and not trashed`;
  return song;
}
