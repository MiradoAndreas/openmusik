import { SavedSongs } from "./saved-songs";
import Link from "next/link";
import {
  AudioLines,
  ArrowDownWideNarrow,
  ChevronDown,
  Copy,
  Download,
  Ellipsis,
  Expand,
  GripVertical,
  Heart,
  LayoutList,
  Music2,
  Plus,
  RefreshCw,
  Repeat,
  Search,
  Share2,
  SlidersHorizontal,
  Sparkles,
  Square,
  Trash2,
  X,
} from "lucide-react";
import { Action, Art, tracks, styles, times, lyrics } from "./shared";
import { Badge } from "./ui/badge";
import { Input } from "./ui/input";
import { Textarea } from "./ui/textarea";
import { Switch } from "./ui/switch";
import { Slider } from "./ui/slider";
const prompt =
  "A dreamy indie pop song about driving home along the coast at sunset. Warm analog synths, airy vocals and a big, bittersweet chorus.";
export function Composer({ custom, busy }: { custom: boolean; busy: boolean }) {
  const value = custom ? lyrics : prompt;
  return (
    <section className="composer">
      <header>
        <div className="modes">
          <Link href="/create" aria-current={!custom}>
            Simple
          </Link>
          <Link href="/custom" aria-current={custom}>
            Custom
          </Link>
        </div>
        <Action icon={ChevronDown} label="v4.5" />
      </header>
      <section>
        <header>
          <h3>{custom ? "Lyrics" : "Song Description"}</h3>
          <Action
            compact
            label="Expand"
            icon={Expand}
            to={custom ? "/lyrics" : undefined}
          />
        </header>
        <Textarea
          aria-label={custom ? "Lyrics" : "Song description"}
          defaultValue={value}
        />
        <header>
          <Action
            icon={Sparkles}
            label={custom ? "Write with AI" : "Inspire me"}
            to={custom ? "/lyrics" : undefined}
          />
          <small>
            {value.length} / {custom ? 5000 : 500}
          </small>
        </header>
      </section>
      <section>
        <header>
          <h3>{custom ? "Styles" : "Inspiration"}</h3>
          <Action compact icon={RefreshCw} label="Refresh" />
        </header>
        {custom && <Input aria-label="Styles" defaultValue={styles[0]} />}
        <div className="row flex-wrap">
          {(custom ? [] : ["indie pop", "synths", "dreamy"])
            .concat(["airy vocals", "nostalgic"])
            .map((l) => (
              <Action key={l} icon={Plus} label={l} />
            ))}
        </div>
      </section>
      <label>
        Instrumental
        <Switch />
      </label>
      {custom && (
        <div className="entry">
          <Music2 />
          <Input defaultValue="Amber Tide" aria-label="Title" />
        </div>
      )}
      <div className="row mt-auto">
        <Action icon={Plus} label="Audio" to="/import" />
        <Action icon={SlidersHorizontal} label="Settings" to="/settings" />
      </div>
      <div className="row commit">
        <Action compact label="Clear" icon={Trash2} to="/" />
        {busy ? (
          <Action icon={Square} label="Stop generation" to="/custom" />
        ) : (
          <Action primary icon={Music2} label="Create" to="/generating" />
        )}
      </div>
    </section>
  );
}
export function Songs({
  library = false,
  busy = false,
}: {
  library?: boolean;
  busy?: boolean;
}) {
  return (
    <section className="songs">
      <header>
        <h2>
          {library ? "Library" : "My Workspace"} <ChevronDown />
        </h2>
        <div className="row">
          <Action label="Newest" icon={ArrowDownWideNarrow} />
          <LayoutList />
        </div>
      </header>
      <div className="row search">
        <div className="entry">
          <Search />
          <Input
            type="search"
            placeholder="Search songs"
            aria-label="Search songs"
          />
        </div>
        <Action label="Filters" icon={SlidersHorizontal} />
        <Action label="Liked" icon={Heart} />
      </div>
      {library && <SavedSongs />}
      {tracks.map((name, id) =>
        busy && id < 2 ? (
          <Link href="/retry" className="song" key={id}>
            <span className="pending">
              <AudioLines />
            </span>
            <div className="grow">
              <b>{name}</b>
              <small>Generating version {id + 1}…</small>
            </div>
            <Slider
              className="max-w-1/3"
              value={[id ? 34 : 47]}
              aria-label="Generation progress"
            />
          </Link>
        ) : (
          <article className="song" key={id}>
            <Link className="row min-w-0 flex-1" href="/library">
              <Art id={id} />
              <div className="min-w-0">
                <b>{name}</b> <Badge>v4.5</Badge>
                <small className="truncate">{styles[id]}</small>
              </div>
            </Link>
            <small>{times[id]}</small>
            <div className="row">
              <span className={id === 0 || id === 4 ? "liked" : ""}>
                <Action compact icon={Heart} label="Like" />
              </span>
              <Action compact icon={Download} label="Download" to="/export" />
              <Action compact icon={Ellipsis} label="More" to="/studio" />
            </div>
          </article>
        ),
      )}
    </section>
  );
}
export function Details({ queue }: { queue: boolean }) {
  return (
    <section className="details">
      {queue ? (
        <>
          <header>
            <h2>Play queue</h2>
            <Action compact icon={X} label="Close" to="/library" />
          </header>
          <h3>Playing now</h3>
          {[0, 2, 3, 4, 5, 6].map((id) => (
            <section key={id}>
              {id === 2 && (
                <header>
                  <h3>Up next</h3>
                  <small>Clear</small>
                </header>
              )}
              <div className="row">
                <Art id={id} />
                <div className="grow">
                  <b>{tracks[id]}</b>
                  <small>{times[id]}</small>
                </div>
                {id ? <GripVertical /> : <AudioLines />}
              </div>
            </section>
          ))}
        </>
      ) : (
        <>
          <Art />
          <header>
            <h2>Amber Tide</h2>
            <Heart />
          </header>
          <p>{styles[0]}</p>
          <div className="row">
            <Action label="Download" icon={Download} to="/export" />
            <Action label="Reuse prompt" icon={Repeat} to="/custom" />
          </div>
          <header>
            <h3>Lyrics</h3>
            <Copy />
          </header>
          <div className="whitespace-pre-line leading-8">{lyrics}</div>
          <div className="row mt-auto">
            <Action
              icon={SlidersHorizontal}
              label="Open in Studio"
              primary
              to="/studio"
            />
            <Action icon={Share2} label="Share" to="/share" />
          </div>
        </>
      )}
    </section>
  );
}
