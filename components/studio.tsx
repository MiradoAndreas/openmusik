"use client";
import dynamic from "next/dynamic";

export const Studio = dynamic(() => import("./arrangement"), {
  ssr: false,
  loading: () => <p>Loading timeline…</p>,
});
