import Link from "next/link";
import Image from "next/image";
import type { LucideIcon } from "lucide-react";
import { Button } from "./ui/button";
export const tracks = [
  "Amber Tide",
  "Amber Tide",
  "After the Rain",
  "Glass House",
  "Soft Focus",
  "Dust & Gold",
  "Silent Peaks",
];
export const times = ["3:24", "2:58", "4:01", "3:32", "2:47", "3:51", "2:23"];
export const styles = [
  "Indie pop, warm analog synths, airy vocals",
  "Indie pop, warm analog synths, airy vocals",
  "Ambient folk, acoustic guitar, intimate",
  "Downtempo, electronic, shimmering pads",
  "Dream pop, shoegaze, reverb",
  "Americana, slide guitar, mellow drums",
  "Cinematic piano, strings, instrumental",
];
export const lyrics = `[Verse 1]
We left our shoes beside the stairs
Salt on our lips, sand in our hair
The last ferry cut a line of gold
You held my hand against the cold`;
export function Art({ id = 0 }: { id?: number }) {
  const file = ["HiwVZ", "xh94P", "tR01V", "R3H00p", "T7kI6", "RsDn9", "bAoxo"][
    id
  ];
  return (
    <Image
      unoptimized
      className="cover"
      width={396}
      height={420}
      alt=""
      src={`/art/${file}.png`}
    />
  );
}
export function Action({
  icon: Icon,
  label,
  to,
  primary = false,
  compact = false,
}: {
  icon: LucideIcon;
  label: string;
  to?: string;
  primary?: boolean;
  compact?: boolean;
}) {
  const content = (
    <>
      <Icon data-icon="inline-start" />
      {!compact && label}
    </>
  );
  return (
    <Button
      aria-label={label}
      title={label}
      variant={primary ? "default" : compact ? "ghost" : "secondary"}
      size={compact ? "icon" : primary ? "lg" : "default"}
      asChild={!!to}
    >
      {to ? <Link href={to}>{content}</Link> : content}
    </Button>
  );
}
export function Wave({ seed = 1 }: { seed?: number }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 240 60"
      preserveAspectRatio="none"
      className="wave"
    >
      {Array.from({ length: 80 }, (_, j) => {
        const h = Math.round(
          3 +
            26 * Math.abs(Math.sin(j * 0.14 + seed) * Math.cos(j * 2.2 + seed)),
        );
        return (
          <path
            key={j}
            stroke="currentColor"
            strokeWidth="1.8"
            d={`M${j * 3 + 1} ${30 - h}v${2 * h}`}
          />
        );
      })}
    </svg>
  );
}
