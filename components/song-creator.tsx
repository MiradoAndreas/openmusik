"use client";
import { useAuth, useClerk } from "@clerk/nextjs";
import { useSearchParams } from "next/navigation";
import {
  Suspense,
  useEffectEvent,
  useEffect,
  useState,
  useRef,
  type FormEvent,
} from "react";
import { ArrowUpRight, LoaderCircle, Music2, Sparkles } from "lucide-react";
import { useRealtimeRun } from "@trigger.dev/react-hooks";
import type { createSong } from "@/src/trigger/create-song";
import { SavedSongs, type SavedSong } from "./saved-songs";
import { Button } from "./ui/button";
import { Switch } from "./ui/switch";
import { Textarea } from "./ui/textarea";
import { Input } from "./ui/input";
import { Art } from "./shared";
import { price, durations, isSongRequest, promptLimit } from "@/lib/music";

const sounds = [
  [
    "Coastal pop",
    "Sunlit coastal pop with clean guitar, a bouncing bass line and an easy singalong chorus.",
  ],
  [
    "Neon nights",
    "Midnight synthwave with pulsing arpeggios, gated drums and a soaring melodic hook.",
  ],
  [
    "Acoustic folk",
    "Intimate folk ballad with fingerpicked guitar, brushed percussion and a quiet string finale.",
  ],
  [
    "Deep house",
    "Deep house at 122 BPM with a rubbery bass groove, crisp hats and warm piano chords.",
  ],
  [
    "Dream pop",
    "Hazy dream pop with shimmering guitars, slow drums and layers of soft analog synths.",
  ],
];

const pendingKey = "openmusik.pendingSong";
type Draft = {
  pair?: boolean;
  prompt: string;
  lyrics: string;
  title: string;
  instrumental: boolean;
  useLyrics: boolean;
  seconds: number;
};

function isDraft(value: unknown): value is Draft {
  return (
    isSongRequest(value) &&
    "lyrics" in value &&
    typeof value.lyrics === "string" &&
    "title" in value &&
    typeof value.title === "string" &&
    "useLyrics" in value &&
    typeof value.useLyrics === "boolean"
  );
}

function description(draft: Draft) {
  return (
    draft.prompt.trim() +
    (draft.useLyrics && !draft.instrumental
      ? "\nSing these lyrics:\n" + draft.lyrics.trim()
      : "")
  );
}

function ResumeSong({ onResume }: { onResume: (draft: Draft) => void }) {
  const id = useSearchParams().get("resumeSong");
  const resume = useEffectEvent(onResume);
  useEffect(() => {
    if (!id) return;
    // Defer consumption until after React's development mount/cleanup cycle.
    const timer = window.setTimeout(() => {
      const url = new URL(location.href);
      if (url.searchParams.get("resumeSong") !== id) return;
      url.searchParams.delete("resumeSong");
      history.replaceState(null, "", url);
      let pending;
      try {
        pending = JSON.parse(sessionStorage.getItem(pendingKey) || "null");
        if (pending?.id !== id) return;
        sessionStorage.removeItem(pendingKey);
      } catch {
        return;
      }
      const { draft, expires } = pending;
      if (
        expires > Date.now() &&
        isDraft(draft) &&
        description(draft).length <= promptLimit
      )
        resume(draft);
    }, 0);
    return () => clearTimeout(timer);
  }, [id]);
  return null;
}

type SongRun = { id: string; publicAccessToken: string };

function SongProgress({
  job,
  finish,
}: {
  job: SongRun;
  finish: (result: SavedSong | string) => void;
}) {
  const { run, error } = useRealtimeRun<typeof createSong>(job.id, {
    accessToken: job.publicAccessToken,
    onComplete(completed) {
      if (completed.status !== "COMPLETED" || !completed.output?.id) {
        const message = completed.metadata?.songError;
        finish(
          typeof message === "string"
            ? message
            : "Generation failed. Check Gateway usage before retrying.",
        );
        return;
      }
      finish(completed.output);
    },
  });

  useEffect(() => {
    if (error)
      finish(
        "Lost connection to Trigger.dev. Your song may still be generating.",
      );
  }, [error, finish]);

  return run?.status === "EXECUTING"
    ? String(run.metadata?.step ?? "Composing your song.")
    : "Waiting for your song.";
}

export function SongCreator({ custom = false }: { custom?: boolean }) {
  const { userId, orgId } = useAuth();
  return <Editor key={orgId ?? userId} custom={custom} />;
}

function Editor({ custom }: { custom: boolean }) {
  const { isLoaded, isSignedIn } = useAuth();
  const clerk = useClerk();
  const [prompt, setPrompt] = useState("");
  const [lyrics, setLyrics] = useState("");
  const [title, setTitle] = useState("");
  const [instrumental, setInstrumental] = useState(false);
  const [useLyrics, setUseLyrics] = useState(custom);
  const [seconds, setSeconds] = useState(30);
  const [job, setJob] = useState<SongRun | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [latest, setLatest] = useState<SavedSong>();
  const request = useRef<AbortController | null>(null);
  const editor = useRef<HTMLTextAreaElement>(null);
  useEffect(
    () => () => {
      request.current?.abort();
    },
    [],
  );
  const withLyrics = useLyrics && !instrumental;
  const [pair, setPair] = useState(false);
  const draft = {
    pair,
    prompt,
    lyrics,
    title,
    instrumental,
    useLyrics,
    seconds,
  };
  const text = description(draft);
  const cost = price(seconds, pair);
  function inspire(value: string) {
    setPrompt(value);
    editor.current?.focus();
  }
  function generate(event: FormEvent) {
    event.preventDefault();
    if (request.current || !isLoaded) return;
    if (!isSignedIn) {
      const url = new URL(location.href);
      try {
        const id = crypto.randomUUID();
        sessionStorage.setItem(
          pendingKey,
          JSON.stringify({
            id,
            draft,
            expires: Date.now() + 15 * 60_000,
          }),
        );
        url.searchParams.set("resumeSong", id);
      } catch {
        setError(
          "Draft storage unavailable. Click Create again after signing in.",
        );
        clerk.openSignIn();
        return;
      }
      clerk.openSignIn({
        forceRedirectUrl: url.href,
        signUpForceRedirectUrl: url.href,
      });
      return;
    }
    void start(draft);
  }

  function resume(draft: Draft) {
    if (request.current) return;
    setPair(!!draft.pair);
    setPrompt(draft.prompt);
    setLyrics(draft.lyrics);
    setTitle(draft.title);
    setInstrumental(draft.instrumental);
    setUseLyrics(draft.useLyrics);
    setSeconds(draft.seconds);
    void start(draft);
  }

  async function start(draft: Draft) {
    const { seconds, instrumental, title } = draft;
    const controller = new AbortController();
    request.current = controller;
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/songs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          prompt: description(draft),
          title,
          seconds,
          instrumental,
          pair: draft.pair,
        }),
      });
      const data = await response.json();
      if (controller.signal.aborted) return;
      if (!response.ok || !data.id || !data.publicAccessToken) {
        finish(data.error || "Could not start song generation.");
        return;
      }
      setJob(data);
    } catch {
      if (!controller.signal.aborted)
        finish("Could not connect. Check Trigger.dev before retrying.");
    }
  }

  function finish(result: SavedSong | string) {
    if (!request.current) return;
    request.current = null;
    if (typeof result === "string") {
      setError(result);
    } else {
      setLatest(result);
    }
    window.dispatchEvent(new Event("songs-changed"));
    setJob(null);
    setBusy(false);
  }

  function stopWaiting() {
    request.current?.abort();
    finish("Stopped waiting. The provider may still charge for this request.");
  }
  return (
    <section className="wide creator">
      {isSignedIn && (
        <Suspense fallback={null}>
          <ResumeSong onResume={resume} />
        </Suspense>
      )}
      <header>
        <h1>Start a song</h1>
        <small>Eleven Music v2.5</small>
      </header>
      <form onSubmit={generate}>
        <fieldset disabled={busy} className="hero min-w-0">
          <h2>What do you want to hear?</h2>
          <div className="prompt">
            <Textarea
              ref={editor}
              aria-label="Song description"
              required
              maxLength={promptLimit}
              placeholder="Describe a genre, mood, story or sound…"
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
            />
            <header>
              <Button
                type="button"
                variant="secondary"
                onClick={() => {
                  const options = sounds.filter((s) => s[1] !== prompt);
                  inspire(
                    options[Math.floor(Math.random() * options.length)][1],
                  );
                }}
              >
                <Sparkles /> Inspire me
              </Button>
              <label>
                <Switch
                  checked={instrumental}
                  onCheckedChange={setInstrumental}
                />{" "}
                Instrumental
              </label>
            </header>
          </div>
          <header>
            <label>
              <Switch
                checked={withLyrics}
                disabled={instrumental || busy}
                onCheckedChange={setUseLyrics}
              />{" "}
              Custom lyrics
            </label>
            <small
              className={text.length > promptLimit ? "text-orange-300" : ""}
            >
              {text.length} / {promptLimit}
            </small>
          </header>
          {withLyrics && (
            <Textarea
              required
              className="min-h-36"
              aria-label="Lyrics"
              placeholder="Enter original lyrics. Include section labels like [Verse] and [Chorus]."
              maxLength={promptLimit}
              value={lyrics}
              onChange={(e) => setLyrics(e.target.value)}
            />
          )}
          <div className="flex flex-wrap gap-3 items-center">
            <Input
              className="flex-1 min-w-40"
              aria-label="Song title"
              placeholder="Song title (optional)"
              maxLength={80}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
            <label>
              Duration
              <select
                className="rounded-lg bg-black/30 p-2"
                value={seconds}
                onChange={(e) => setSeconds(Number(e.target.value))}
              >
                {durations.map((d) => (
                  <option key={d} value={d}>
                    {d < 60 ? d + " sec" : d / 60 + " min"}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <Switch checked={pair} onCheckedChange={setPair} /> Two takes
            </label>
            <Button
              type="submit"
              disabled={
                !isLoaded ||
                busy ||
                !prompt.trim() ||
                text.length > promptLimit ||
                (withLyrics && !lyrics.trim())
              }
            >
              {busy ? <LoaderCircle className="animate-spin" /> : <Music2 />}
              {busy ? "Creating…" : "Create · " + cost + " credits"}
            </Button>
          </div>
        </fieldset>
      </form>
      {busy && (
        <header role="status">
          <span>
            {job ? (
              <SongProgress key={job.id} job={job} finish={finish} />
            ) : (
              "Submitting your song."
            )}{" "}
            Keep this page open.
          </span>
          <Button variant="secondary" onClick={stopWaiting}>
            Stop waiting
          </Button>
        </header>
      )}
      {error && (
        <p role="alert" className="mt-4 text-orange-200">
          {error}
        </p>
      )}
      <SavedSongs
        latest={latest}
        busy={busy}
        reuse={(song) => {
          setPrompt(song.prompt);
          setLyrics("");
          setUseLyrics(false);
          setSeconds(song.seconds);
          setInstrumental(song.instrumental);
          editor.current?.focus();
        }}
      />
      <h2>Start with a sound</h2>
      <section className="sounds">
        {sounds.map(([name, value], i) => (
          <button
            type="button"
            disabled={busy}
            key={name}
            onClick={() => inspire(value)}
          >
            <Art id={i} />
            <header>
              {name}
              <ArrowUpRight />
            </header>
          </button>
        ))}
      </section>
    </section>
  );
}
