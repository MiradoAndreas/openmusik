"use client";
import { useRouter } from "next/navigation";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from "./ui/dialog";
export function Overlay({
  title,
  back,
  children,
}: {
  title: string;
  back: string;
  children: React.ReactNode;
}) {
  const router = useRouter();
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) router.push(back);
      }}
    >
      <DialogContent className="overlay" data-screen={title}>
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription className="sr-only">
          {title} for Amber Tide
        </DialogDescription>
        {children}
      </DialogContent>
    </Dialog>
  );
}
