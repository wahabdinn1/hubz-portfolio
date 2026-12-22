"use client";

import { useState } from "react";
import { Pause, Play } from "lucide-react";

const SEPARATOR = "✦";

export default function Marquee({
  items,
  label,
}: {
  items: string[];
  label: string;
}) {
  const [paused, setPaused] = useState(false);

  const row = (hidden: boolean, className: string) => (
    <div
      aria-hidden={hidden || undefined}
      className={`${className} flex shrink-0 items-center whitespace-nowrap py-4 group-hover:[animation-play-state:paused] group-focus-within:[animation-play-state:paused] motion-reduce:animate-none ${
        paused ? "[animation-play-state:paused]" : ""
      }`}
    >
      {items.map((item) => (
        <span key={item} className="flex items-center">
          <span className="mx-5 font-heading text-xl font-extrabold uppercase sm:text-2xl">
            {item}
          </span>
          <span aria-hidden="true" className="text-lg">
            {SEPARATOR}
          </span>
        </span>
      ))}
    </div>
  );

  return (
    <section
      aria-label={label}
      className="group relative flex w-full overflow-x-hidden border-y-3 border-border bg-main pr-14 text-main-foreground"
    >
      {row(false, "animate-marquee")}
      {row(true, "absolute top-0 animate-marquee2 motion-reduce:hidden")}
      <div className="absolute inset-y-0 right-0 z-10 flex items-center border-l-3 border-border bg-main px-2.5">
        <button
          type="button"
          onClick={() => setPaused((prev) => !prev)}
          aria-pressed={paused}
          aria-label={paused ? "Resume marquee" : "Pause marquee"}
          className="inline-flex size-9 cursor-pointer items-center justify-center rounded-base border-2 border-border bg-secondary-background text-foreground shadow-sm transition-colors hover:bg-foreground hover:text-secondary-background"
        >
          {paused ? (
            <Play className="size-4" strokeWidth={2.5} aria-hidden="true" />
          ) : (
            <Pause className="size-4" strokeWidth={2.5} aria-hidden="true" />
          )}
        </button>
      </div>
    </section>
  );
}
