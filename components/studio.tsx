import {
  History,
  Layers,
  Share2,
  Download,
  Undo2,
  Redo2,
  MousePointer2,
  Scissors,
  Magnet,
  Sparkles,
  Plus,
  ZoomOut,
  ZoomIn,
  Volume2,
} from "lucide-react";
import { Action, Art, Wave } from "./shared";
const parts = ["Intro", "Verse 1", "Chorus", "Verse 2", "Chorus", "Outro"];
const instruments = [
  "Lead vocal",
  "Backing vocals",
  "Drums",
  "Bass",
  "Guitar",
  "Synths",
];
export function Studio() {
  return (
    <section className="studio">
      <header>
        <div className="row">
          <Art />
          <div>
            <h2>Amber Tide</h2>
            <small>Studio　/　Version 3　·　Saved</small>
          </div>
        </div>
        <div className="row">
          <Action icon={History} label="History" to="/history" />
          <Action icon={Layers} label="Stems" to="/stems" />
          <Action icon={Share2} label="Share" to="/share" />
          <Action primary icon={Download} label="Export" to="/export" />
        </div>
      </header>
      <div className="timeline">
        <section>
          <header>
            <div className="row">
              <Undo2 />
              <Redo2 />
              <MousePointer2 />
              <Scissors />
              <Magnet />
            </div>
            <span>104 BPM　 /　 A minor　 /　 4⁄4</span>
            <div className="row">
              <Action icon={Sparkles} label="Replace" to="/replace" />
              <Action icon={Plus} label="Extend" />
              <ZoomOut />
              <ZoomIn />
            </div>
          </header>
          <div className="board">
            <div />
            <div className="ruler">
              {Array.from({ length: 10 }, (_, j) => (
                <small key={j}>
                  {Math.floor(j / 3)}:{["00", "20", "40"][j % 3]}
                </small>
              ))}
            </div>
            <div />
            <div className="clips">
              {parts.map((l, k) => (
                <span key={k}>{l}</span>
              ))}
            </div>
            {instruments.map((name, j) => (
              <div className="lane" key={name}>
                <section>
                  <b>{name}</b>
                  <div className="row">
                    <Volume2 />
                    M　S
                    <meter aria-label={name + " gain"} value={0.8 - 0.07 * j} />
                  </div>
                </section>
                <div className="clips">
                  {parts.map((part, k) => (
                    <div key={k}>
                      {(j > 1 ||
                        (j === 0 && k > 0 && k < 5) ||
                        (j === 1 && (k === 2 || k === 4))) && (
                        <Wave seed={j + k + 1} />
                      )}
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </section>
  );
}
