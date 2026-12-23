const SEPARATOR = "•";

export default function Marquee({
  items,
  label,
}: {
  items: string[];
  label: string;
}) {
  const row = (hidden: boolean, className: string) => (
    <div
      aria-hidden={hidden || undefined}
      className={`${className} flex shrink-0 items-center whitespace-nowrap py-3.5 group-hover:[animation-play-state:paused] group-focus:[animation-play-state:paused] group-focus-within:[animation-play-state:paused] motion-reduce:animate-none`}
    >
      {items.map((item) => (
        <span key={item} className="flex items-center">
          <span className="mx-5 text-sm font-medium sm:text-base">{item}</span>
          <span aria-hidden="true" className="text-border-strong">
            {SEPARATOR}
          </span>
        </span>
      ))}
    </div>
  );

  return (
    <section
      tabIndex={0}
      aria-label={label}
      className="group relative flex w-full overflow-x-hidden border-y border-border bg-secondary-background/60 text-foreground/75"
    >
      {row(false, "animate-marquee")}
      {row(true, "absolute top-0 animate-marquee2 motion-reduce:hidden")}
    </section>
  );
}
