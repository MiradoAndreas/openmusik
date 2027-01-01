import { Action, Art } from "@/components/shared";
import {
  Upload,
  ArrowUpRight,
  Music2,
  Sparkles,
  NotebookPen,
} from "lucide-react";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import Link from "next/link";
export default function Home() {
  return (
    <section className="wide">
      <header>
        <h1>Start a song</h1>
        <Action icon={Upload} label="Import audio" to="/import" />
      </header>
      <section className="hero">
        <h2>What do you want to hear?</h2>
        <div className="prompt">
          <Textarea
            aria-label="Song description"
            placeholder="Describe a genre, mood, story or sound…"
          />
          <div className="row">
            <Action icon={Sparkles} label="Inspire me" to="/create" />
            <label>
              <Switch /> Instrumental
            </label>
          </div>
        </div>
        <header>
          <Action icon={NotebookPen} label="Custom lyrics" to="/custom" />
          <Action icon={Music2} label="Create" primary to="/generating" />
        </header>
      </section>
      <h2>Start with a sound</h2>
      <section className="sounds">
        {[
          "Coastal pop",
          "Neon nights",
          "Acoustic folk",
          "Deep house",
          "Dream pop",
        ].map((l, j) => (
          <Link key={l} href="/create">
            <Art id={j} />
            <header>
              {l}
              <ArrowUpRight />
            </header>
          </Link>
        ))}
      </section>
    </section>
  );
}
