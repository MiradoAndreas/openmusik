import {
  Upload,
  Mic,
  Play,
  Plus,
  Check,
  Sparkles,
  Undo2,
  GripVertical,
  Ellipsis,
  Pencil,
  RefreshCw,
  History,
  Layers,
  Link2,
  Download,
} from "lucide-react";
import { Art, Action, Wave, lyrics } from "./shared";
import { Overlay } from "./overlay";
import { ToggleGroup, ToggleGroupItem } from "./ui/toggle-group";
import { Field, FieldGroup, FieldLabel } from "./ui/field";
import { RadioGroup, RadioGroupItem } from "./ui/radio-group";
import { Checkbox } from "./ui/checkbox";
import { Slider } from "./ui/slider";
import { Input } from "./ui/input";
import { Textarea } from "./ui/textarea";
import { Separator } from "./ui/separator";
const titles = {
  import: "Import audio",
  lyrics: "Lyrics editor",
  settings: "Generation settings",
  retry: "Generation interrupted",
  replace: "Replace section",
  history: "Version history",
  stems: "Stem separation",
  export: "Export",
  share: "Share",
};
function Choices({ items }: { items: string[] }) {
  return (
    <ToggleGroup type="single" spacing={2} defaultValue={items[0]}>
      {items.map((l) => (
        <ToggleGroupItem key={l} value={l}>
          {l}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}
function Content({ id }: { id: string }) {
  switch (id) {
    case "import":
      return (
        <>
          <div className="row">
            <Action icon={Upload} label="Upload file" />
            <Action icon={Mic} label="Record" />
          </div>
          <div className="clip">
            <header>
              <div className="row">
                <Play /> Coast demo.wav
              </div>
              0:28
            </header>
            <Wave />
          </div>
          <Field>
            <FieldLabel>Use as</FieldLabel>
            <Choices items={["Inspiration", "Extend", "Cover"]} />
          </Field>
          <label>
            <Checkbox defaultChecked />I have permission to use this audio.
          </label>
          <Action icon={Plus} label="Add audio" primary />
        </>
      );
    case "lyrics":
      return (
        <>
          <div className="row">
            <Action icon={Plus} label="Add section" />
            <Action icon={Sparkles} label="Rewrite" />
            <Action icon={Undo2} label="Undo" />
          </div>
          <section className="lyrics">
            <Textarea
              aria-label="Lyrics"
              defaultValue={
                lyrics +
                "\n\n[Chorus]\nAmber tide, let the daylight stay\nKeep the last boat half a mile away\nWhile the harbor lights come on in pairs\nLeave our shoes beside the stairs"
              }
            />
            <div>
              <h3>Song structure</h3>
              {["Verse 1", "Chorus"].map((l) => (
                <header key={l}>
                  <GripVertical />
                  {l}
                  <Ellipsis />
                </header>
              ))}
              <Action icon={Plus} label="Add bridge" />
            </div>
          </section>
          <Action primary icon={Check} label="Save lyrics" to="/custom" />
        </>
      );
    case "settings":
      return (
        <>
          <FieldGroup>
            <Field>
              <FieldLabel>Vocal preference</FieldLabel>
              <Choices items={["Auto", "Female", "Male"]} />
            </Field>
            {["Style influence", "Weirdness"].map((l, j) => (
              <Field key={l}>
                <header>
                  {l}
                  <strong>{j ? 35 : 75}%</strong>
                </header>
                <Slider aria-label={l} defaultValue={[j ? 35 : 75]} />
              </Field>
            ))}
            <Field>
              <FieldLabel htmlFor="exclude">Exclude styles</FieldLabel>
              <Input id="exclude" defaultValue="Heavy distortion, trap drums" />
            </Field>
          </FieldGroup>
          <header>
            <button>Reset defaults</button>
            <Action primary icon={Check} label="Apply" to="/custom" />
          </header>
        </>
      );
    case "retry":
      return (
        <>
          <div>The connection dropped before both takes finished.</div>
          <p>Your lyrics, style and settings are saved.</p>
          <div className="row justify-end">
            <Action icon={Pencil} label="Edit prompt" to="/custom" />
            <Action
              primary
              icon={RefreshCw}
              label="Try again"
              to="/generating"
            />
          </div>
        </>
      );
    case "replace":
      return (
        <>
          <header>
            <strong>Chorus　·　1:06 – 1:40</strong>
            <Action icon={Play} label="Preview" />
          </header>
          <div className="clip">
            <Wave />
          </div>
          <Field>
            <FieldLabel htmlFor="instruction">Describe the change</FieldLabel>
            <Textarea
              id="instruction"
              defaultValue="Lift the chorus with layered harmonies and a brighter guitar."
            />
          </Field>
          <p>The original version will stay in your history.</p>
          <Action icon={Sparkles} label="Generate takes" primary />
        </>
      );
    case "history":
      return (
        <>
          {["Chorus harmonies", "Longer intro", "Original generation"].map(
            (l, j) => (
              <div key={l} className="row">
                <Art />
                <div className="grow">
                  <b>{l}</b>
                  <small>
                    {["V3 · Current · 3:24", "V2 · 3:24", "V1 · 3:08"][j]}
                  </small>
                </div>
                <Play />
                {j > 0 && <Action icon={History} label="Restore" />}
              </div>
            ),
          )}
          <Separator />
          <p>Restoring a version creates a new copy.</p>
        </>
      );
    default: {
      const options =
        id === "export"
          ? ["WAV · 24-bit, 48 kHz", "MP3 · 320 kbps", "Stems · ZIP archive"]
          : id === "share"
            ? ["Private", "Anyone with the link"]
            : ["Vocals and instrumental", "Separate all six tracks"];
      return (
        <>
          <div className="row">
            <Art />
            <div>
              <h3>Amber Tide</h3>
              <small>Version 3　·　3:24</small>
            </div>
          </div>
          <Separator />
          <RadioGroup
            aria-label={id}
            defaultValue={options[id === "export" ? 0 : 1]}
          >
            {options.map((l) => (
              <label key={l}>
                <RadioGroupItem value={l} />
                {l}
              </label>
            ))}
          </RadioGroup>
          {id === "share" ? (
            <label>
              <Checkbox />
              Allow downloads
            </label>
          ) : (
            <p>
              {id === "export"
                ? "Amber Tide.wav · Approx. 59 MB"
                : "Lead vocal, backing vocals, drums, bass, guitar and synths"}
            </p>
          )}
          <Action
            primary
            icon={id === "share" ? Link2 : id === "stems" ? Layers : Download}
            label={
              id === "share"
                ? "Copy link"
                : id === "stems"
                  ? "Separate stems"
                  : "Download WAV"
            }
          />
        </>
      );
    }
  }
}
export function ScreenDialog({ id }: { id: string }) {
  if (!Object.hasOwn(titles, id)) return null;
  return (
    <Overlay
      title={titles[id as keyof typeof titles]}
      back={
        id === "import"
          ? "/create"
          : id === "retry"
            ? "/generating"
            : ["settings", "lyrics"].includes(id)
              ? "/custom"
              : "/studio"
      }
    >
      <Content id={id} />
    </Overlay>
  );
}
