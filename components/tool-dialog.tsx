"use client";
import { RadioGroup, RadioGroupItem } from "./ui/radio-group";
import { Art } from "./shared";
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from "./ui/dialog";
import { Input } from "./ui/input";
import { Button } from "./ui/button";
import type { ReactNode } from "react";

export function ToolDialog({
  title,
  children,
  label = title,
  open,
  onOpenChange,
}: {
  title: string;
  children: ReactNode;
  label?: ReactNode;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {label !== null && (
        <DialogTrigger asChild>
          <Button type="button" variant="secondary">
            {label}
          </Button>
        </DialogTrigger>
      )}
      <DialogContent
        className="overlay"
        data-screen={title}
        aria-describedby={undefined}
      >
        <DialogTitle>{title}</DialogTitle>
        {children}
      </DialogContent>
    </Dialog>
  );
}

export function NameDialog({
  title,
  initialName,
  action,
  onSave,
  onClose,
}: {
  title: string;
  initialName: string;
  action: string;
  onSave: (name: string) => void;
  onClose: () => void;
}) {
  return (
    <ToolDialog
      title={title}
      label={null}
      open
      onOpenChange={(open) => { if (!open) onClose(); }}
    >
      <form
        className="grid gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          event.stopPropagation();
          const name = String(new FormData(event.currentTarget).get("name")).trim();
          if (!name) return;
          onSave(name);
          onClose();
        }}
      >
        <Input name="name" aria-label={title} defaultValue={initialName} required />
        <Button type="submit">{action}</Button>
      </form>
    </ToolDialog>
  );
}

export function Choices({
  items,
  value,
  onChange,
}: {
  items: Record<string, string>;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <RadioGroup value={value} onValueChange={onChange}>
      {Object.entries(items).map(([key, label]) => (
        <label key={key}>
          <RadioGroupItem value={key} />
          {label}
        </label>
      ))}
    </RadioGroup>
  );
}
export function SongCard({
  song,
  subtitle,
}: {
  song: { name: string; seconds: number };
  subtitle?: string;
}) {
  return (
    <div className="row min-w-0">
      <Art />
      <div className="min-w-0">
        <b className="block truncate">{song.name}</b>
        <small>
          {subtitle} · {Math.floor(song.seconds / 60)}:
          {String(song.seconds % 60).padStart(2, "0")}
        </small>
      </div>
    </div>
  );
}
