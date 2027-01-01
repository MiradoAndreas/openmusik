import {
  Folder,
  Plus,
  ArrowDownWideNarrow,
  RotateCcw,
  Trash2,
  Ellipsis,
} from "lucide-react";
import Link from "next/link";
import { Action, Art } from "./shared";
const spaces = ["My Workspace", "Coastal Sessions", "Late Night Demos"];
export function Collection({ trash }: { trash: boolean }) {
  return (
    <section className="wide">
      <header>
        <h1>{trash ? "Trash" : "Workspaces"}</h1>
        {!trash && <Action icon={Plus} label="New workspace" primary />}
      </header>
      {trash ? (
        <p>Deleted songs stay here for 30 days.</p>
      ) : (
        <>
          <h2>Pinned</h2>
          <div className="sounds">
            {spaces.map((name, j) => (
              <Link key={name} href="/create">
                <Art id={[3, 0, 1][j]} />
                <header>
                  {name}
                  <Ellipsis />
                </header>
                <small>{[7, 12, 5][j]} songs</small>
              </Link>
            ))}
          </div>
          <header>
            <h2>All workspaces</h2>
            <Action icon={ArrowDownWideNarrow} label="Last edited" />
          </header>
        </>
      )}
      {(trash ? ["Sunset Sketch", "Morning Air", "High Water"] : spaces).map(
        (name, j) => (
          <article key={name} className="song">
            {trash ? <Art id={[5, 2, 3][j]} /> : <Folder />}
            <div className="grow">
              <b>{name}</b>
              {trash && <small>My Workspace</small>}
            </div>
            {trash ? (
              <>
                <small>{[28, 19, 3][j]} days left</small>
                <Action icon={RotateCcw} label="Restore" />
                <Action compact label="Delete" icon={Trash2} />
              </>
            ) : (
              <>
                <small>{[7, 12, 5][j]} songs</small>
                <small>{["Just now", "Yesterday", "5 days ago"][j]}</small>
                <Ellipsis />
              </>
            )}
          </article>
        ),
      )}
    </section>
  );
}
