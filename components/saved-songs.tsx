"use client";

import { useAuth } from "@clerk/nextjs";
import { Download } from "lucide-react";
import { useEffect, useState } from "react";

export type SavedSong = { id: string; name: string };

export function SavedSongs({ latest }: { latest?: SavedSong }) {
  const { userId } = useAuth();
  return userId ? <History key={userId} latest={latest} /> : null;
}

function History({ latest }: { latest?: SavedSong }) {
  const [songs, setSongs] = useState<SavedSong[]>([]);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/songs", { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error();
        setSongs(await response.json());
      })
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true);
      });
    return () => controller.abort();
  }, [latest]);

  const visible = latest ? [latest, ...songs.filter(s => s.id !== latest.id)] : songs;
  if (!visible.length && !failed) return null;
  return (
    <section aria-label="Generated songs" className="grid gap-4 mt-6">
      <h2>Your takes</h2>
      {failed && <p>Could not load saved songs. Refresh to try again.</p>}
      {visible.map(({ id, name }) => (
        <div className="grid gap-3 rounded-2xl bg-white/5 p-4" key={id}>
          <header>
            <b className="break-all">{name}</b>
            <a className="row" href={`/api/songs/${id}`} download={name + ".mp3"}>
              <Download /> MP3
            </a>
          </header>
          <audio className="w-full" controls preload="none" src={`/api/songs/${id}`} />
        </div>
      ))}
    </section>
  );
}
