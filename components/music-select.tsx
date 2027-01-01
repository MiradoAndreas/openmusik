"use client";
import { durations } from "@/lib/music";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "./ui/select";

type Option = { value: string; label: string };

export function MusicSelect({
  label,
  value,
  options,
  onChange,
  disabled,
}: {
  label: string;
  value: string;
  options: (string | Option)[];
  onChange: (value: string) => void;
  disabled?: boolean;
}) {
  return (
    <Select
      value={value}
      disabled={disabled || !options.length}
      onValueChange={(next) => {
        if (next) onChange(next);
      }}
    >
      <SelectTrigger
        aria-label={label}
        className="min-w-0 max-w-full rounded-full border-0 bg-card px-3 text-[13px] font-semibold dark:bg-card"
      >
        <SelectValue />
      </SelectTrigger>
      <SelectContent
        position="popper"
        align="start"
        className="max-w-[min(28rem,90vw)] rounded-2xl"
      >
        <SelectGroup>
          {options.map((option) => {
            const item =
              typeof option === "string"
                ? { value: option, label: option }
                : option;
            return (
              <SelectItem
                key={item.value}
                value={item.value}
                className="min-h-9 rounded-xl text-[13px] break-words data-[state=checked]:text-primary"
              >
                {item.label}
              </SelectItem>
            );
          })}
        </SelectGroup>
      </SelectContent>
    </Select>
  );
}

const durationOptions = durations.map((d) => ({
  value: String(d),
  label: d < 60 ? d + " sec" : d / 60 + " min",
}));
export function DurationSelect({
  label,
  seconds,
  onChange,
  disabled,
}: {
  label: string;
  seconds: number;
  onChange: (seconds: number) => void;
  disabled: boolean;
}) {
  return (
    <MusicSelect
      label={label}
      value={String(seconds)}
      options={durationOptions}
      onChange={(value) => onChange(Number(value))}
      disabled={disabled}
    />
  );
}
