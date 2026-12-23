export function SectionHeading({
  id,
  title,
  intro,
}: {
  id: string;
  title: string;
  intro?: string;
}) {
  return (
    <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] md:items-end">
      <h2 id={id} className="text-[clamp(1.75rem,3.5vw,2.75rem)] font-medium tracking-tight">
        {title}
      </h2>
      {intro && (
        <p className="max-w-[48ch] text-base leading-relaxed text-muted sm:text-lg">
          {intro}
        </p>
      )}
    </div>
  );
}
