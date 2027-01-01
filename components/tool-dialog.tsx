"use client";
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from "./ui/dialog";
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
