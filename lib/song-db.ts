import postgres from "postgres";

let pool: ReturnType<typeof postgres> | undefined;

export function database() {
  const { DATABASE_URL, DATABASE_CA_BASE64 } = process.env;
  if (!DATABASE_URL || !DATABASE_CA_BASE64)
    throw new Error("Missing song database configuration");
  // Railway issues the server certificate for localhost under this database's own CA.
  return (pool ??= postgres(DATABASE_URL, {
    ssl: {
      ca: Buffer.from(DATABASE_CA_BASE64, "base64"),
      servername: "localhost",
      rejectUnauthorized: true,
    },
    max: 3,
    idle_timeout: 15,
    connect_timeout: 10,
  }));
}

type Song = { id: string; name: string; prompt: string };

export function listSongs(orgId: string) {
  return database()<Song[]>`
    SELECT id, name, prompt, seconds, instrumental, favorite, trashed FROM songs WHERE owner_id = ${orgId} ORDER BY created_at DESC
  `;
}

export async function ownsSong(orgId: string, id: string) {
  const rows = await database()`
    SELECT 1 FROM songs WHERE owner_id = ${orgId} AND id = ${id} AND NOT trashed
  `;
  return rows.length === 1;
}

export async function saveSong(
  song: Song & {
    orgId: string;
    seconds: number;
    instrumental: boolean;
  },
) {
  const { id, orgId, name, seconds, instrumental, prompt } = song;
  // Reuse the object ID on transient failures without regenerating the audio.
  for (let attempt = 0; ; attempt++) {
    try {
      await database()`
        INSERT INTO songs (id, owner_id, name, seconds, instrumental, prompt)
        VALUES (${id}, ${orgId}, ${name}, ${seconds}, ${instrumental}, ${prompt})
        ON CONFLICT (id) DO NOTHING
      `;
      return {
        id,
        name,
        prompt,
        seconds,
        instrumental,
        favorite: false,
        trashed: false,
      };
    } catch (error) {
      if (attempt >= 2) throw error;
      await new Promise((resolve) => setTimeout(resolve, 1000 * (attempt + 1)));
    }
  }
}
