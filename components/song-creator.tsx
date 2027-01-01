"use client";
import { ScrollArea } from "./ui/scroll-area";

import { DurationSelect } from "./music-select";
import { Dialog, DialogContent, DialogTitle } from "./ui/dialog";
import { ToolDialog } from "./tool-dialog";
import { NotebookPen } from "lucide-react";
import { drumTempo } from "@/lib/music";
import { Settings, Lyrics, ImportAudio } from "./composer-tools";
import { useAuth, useClerk } from "@clerk/nextjs";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Fragment,
  Suspense,
  useEffectEvent,
  useEffect,
  useState,
  useRef,
  type FormEvent,
} from "react";
import { ArrowUpRight, LoaderCircle, Music2, Sparkles } from "lucide-react";
import { SongProgress, type SongRun } from "./song-progress";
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
  drumId?: string;
  settings?: string;
  pair?: boolean;
  prompt: string;
  lyrics: string;
  title: string;
  instrumental: boolean;
  useLyrics: boolean;
  seconds: number;
};

function storeDraft(draft: Draft, url: URL) {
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
}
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
    (draft.settings ? "\n" + draft.settings : "") +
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

export function SongCreator({
  custom = false,
  home = false,
}: {
  home?: boolean;
  custom?: boolean;
}) {
  const { userId, orgId } = useAuth();
  return <Editor key={orgId ?? userId} custom={custom} home={home} />;
}

function Editor({ custom, home }: { custom: boolean; home: boolean }) {
  const [landing, setLanding] = useState(home);
  const { isLoaded, isSignedIn } = useAuth();
  const clerk = useClerk();
  const router = useRouter();
  const [prompt, setPrompt] = useState("");
  const [lyrics, updateLyrics] = useState("");
  const [writing, setWriting] = useState(false);
  const lyricsRevision = useRef(0);
  function setLyrics(value: string) {
    lyricsRevision.current++;
    updateLyrics(value);
  }
  async function writeLyrics(
    change: (text: string) => void,
    report: (message: string) => void,
  ) {
    const revision = lyricsRevision.current;
    setWriting(true);
    try {
      const r = await fetch("/api/lyrics", {
        method: "POST",
        body: JSON.stringify({ prompt: prompt + "\n" + lyrics }),
      });
      if (!r.ok) throw Error();
      const data = await r.json();
      if (revision === lyricsRevision.current) {
        change(data.text);
        report("Draft · " + data.cost + " credits");
      }
      window.dispatchEvent(new Event("songs-changed"));
    } catch {
      report("Could not write lyrics. Check your plan and credits.");
    } finally {
      setWriting(false);
    }
  }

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
  const [settings, configure] = useState("");
  const [drumId, attachDrums] = useState<string>();
  const draft = {
    drumId,
    settings,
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
        storeDraft(draft, url);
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
    attachDrums(draft.drumId);
    configure(draft.settings ?? "");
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
    setLanding(false);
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
          drumId: draft.drumId,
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
  const Panel = landing ? Fragment : ScrollArea;
  const audio = (
    <ImportAudio
      done={(mode, id, description) => {
        setLanding(false);
        if (mode === "Beatbox drums") attachDrums(id);
        else setPrompt(description);
        window.dispatchEvent(new Event("songs-changed"));
        if (mode === "Extend") router.push("/studio?extend=" + id);
      }}
    />
  );
  const submit = (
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
  );
  return (
    <section className={landing ? "wide creator" : "split creator"}>
      {isSignedIn && (
        <Suspense fallback={null}>
          <ResumeSong onResume={resume} />
        </Suspense>
      )}
      {landing && (
        <header>
          <h1>Start a song</h1>
          {audio}
        </header>
      )}
      <Panel>
        <form
          className={landing ? undefined : "composer"}
          onSubmit={(event) => generate(event)}
        >
          <fieldset
            disabled={busy}
            className={landing ? "hero min-w-0" : "grid gap-4 min-w-0"}
          >
            {!landing && (
              <header>
                <div className="modes">
                  {["Simple", "Custom"].map((name, i) => (
                    <button
                      key={name}
                      type="button"
                      aria-current={withLyrics === !!i}
                      onClick={() => {
                        setUseLyrics(!!i);
                        if (i) setInstrumental(false);
                      }}
                    >
                      {name}
                    </button>
                  ))}
                </div>
                <small>Eleven Music</small>
              </header>
            )}
            {withLyrics && !landing && (
              <section>
                <header>
                  <h3>Lyrics</h3>
                  <ToolDialog title="Lyrics editor" label="Expand">
                    <Lyrics
                      writing={writing}
                      write={writeLyrics}
                      lyrics={lyrics}
                      save={setLyrics}
                      prompt={prompt}
                    />
                  </ToolDialog>
                </header>
                <textarea
                  className="lyrics-input"
                  aria-label="Lyrics"
                  maxLength={2000}
                  placeholder="Enter original lyrics"
                  value={lyrics}
                  onChange={(e) => setLyrics(e.target.value)}
                />
              </section>
            )}
            {landing && <h2>What do you want to hear?</h2>}
            <div className="prompt">
              {!landing && (
                <h3 className="mb-3">
                  {withLyrics ? "Styles" : "Song Description"}
                </h3>
              )}
              <Textarea
                ref={editor}
                aria-label="Song description"
                required
                maxLength={promptLimit}
                placeholder="Describe a genre, mood, story or sound…"
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
              />
              <div className="row">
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
                {landing ? (
                  <label>
                    <Switch
                      checked={instrumental}
                      onCheckedChange={setInstrumental}
                    />{" "}
                    Instrumental
                  </label>
                ) : (
                  <small>
                    {text.length} / {promptLimit}
                  </small>
                )}
              </div>
            </div>
            {drumId && (
              <div className="grid gap-2">
                <div className="row">
                  Drum loop
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => attachDrums(undefined)}
                  >
                    Remove
                  </Button>
                </div>
                <audio
                  controls
                  loop
                  aria-label="Drum loop"
                  className="w-full"
                  src={"/api/songs/" + drumId}
                />
              </div>
            )}
            {!landing && (
              <section>
                <header>
                  <h3>Inspiration</h3>
                </header>
                <div className="flex gap-2 flex-wrap">
                  {[
                    "Indie pop",
                    "Synths",
                    "Dreamy",
                    "Airy vocals",
                    "Nostalgic",
                  ].map((t) => (
                    <Button
                      key={t}
                      type="button"
                      variant="secondary"
                      onClick={() =>
                        setPrompt([prompt, t].filter(Boolean).join(", "))
                      }
                    >
                      {t}
                    </Button>
                  ))}
                </div>
              </section>
            )}
            {landing ? (
              <header>
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => {
                    setLanding(false);
                    setInstrumental(false);
                    setUseLyrics(true);
                  }}
                >
                  <NotebookPen /> Custom lyrics
                </Button>
                {submit}
              </header>
            ) : (
              <>
                <label>
                  Instrumental
                  <Switch
                    checked={instrumental}
                    onCheckedChange={setInstrumental}
                  />
                </label>
                <div className="row">
                  {audio}
                  <Settings apply={configure} />
                </div>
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
                    <DurationSelect
                      label="Duration"
                      seconds={seconds}
                      onChange={setSeconds}
                      disabled={busy}
                    />
                  </label>
                  <label>
                    <Switch checked={pair} onCheckedChange={setPair} /> Two
                    takes
                  </label>
                  {submit}
                </div>
              </>
            )}
          </fieldset>
        </form>
      </Panel>
      <Panel>
        <div className={landing ? "home-status" : "songs"}>
          {busy && (
            <>
              {Array.from({ length: pair ? 2 : 1 }, (_, i) => (
                <article className="song" key={i}>
                  <span className="pending">
                    <Music2 />
                  </span>
                  <div className="min-w-0 grow">
                    <b className="truncate block">{title || prompt}</b>
                    <small>Generating version {i + 1}…</small>
                  </div>
                  <progress aria-label="Generating" className="w-1/3" />
                </article>
              ))}
              <header className="my-4" role="status">
                <span>
                  {job ? (
                    <SongProgress key={job.id} job={job} finish={finish} />
                  ) : (
                    "Submitting your song."
                  )}{" "}
                  Keep this page open.
                </span>
                {job && (
                  <Button
                    onClick={async () => {
                      const r = await fetch("/api/stop", {
                        method: "POST",
                        body: JSON.stringify({ id: job.id }),
                      });
                      setError(
                        r.ok
                          ? "Stopping after the current take."
                          : "Could not stop generation.",
                      );
                    }}
                  >
                    Stop generation
                  </Button>
                )}
                <Button variant="secondary" onClick={stopWaiting}>
                  Stop waiting
                </Button>
              </header>
            </>
          )}
          {error && busy && <p role="status">{error}</p>}
          {error && !busy && (
            <Dialog
              open
              onOpenChange={(v) => {
                if (!v) setError("");
              }}
            >
              <DialogContent className="overlay" aria-describedby={undefined}>
                <DialogTitle>Generation interrupted</DialogTitle>
                <p role="alert" className="grid gap-6">
                  {error}
                  {!busy && (
                    <span className="row justify-end">
                      <Button
                        variant="secondary"
                        onClick={() => {
                          setError("");
                          editor.current?.focus();
                        }}
                      >
                        Edit prompt
                      </Button>
                      {isSignedIn && (
                        <Button
                          disabled={!isSongRequest({ ...draft, prompt: text })}
                          onClick={() => start(draft)}
                        >
                          Try again
                        </Button>
                      )}
                    </span>
                  )}
                </p>
              </DialogContent>
            </Dialog>
          )}
          {!landing && (
            <SavedSongs
              latest={latest}
              busy={busy}
              reuse={(song) => {
                if (song.instrumental && drumTempo(song.prompt)) {
                  setLanding(false);
                  attachDrums(song.id);
                  return;
                }
                setPrompt(song.prompt);
                setLyrics("");
                setUseLyrics(false);
                configure("");
                setSeconds(durations.find((d) => d >= song.seconds) ?? 180);
                setInstrumental(song.instrumental);
                editor.current?.focus();
              }}
            />
          )}
        </div>
      </Panel>
      {landing && (
        <>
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
        </>
      )}
    </section>
  );
}
