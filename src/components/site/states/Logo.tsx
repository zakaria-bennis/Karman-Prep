// A university's logo, by day and by night, or its name set in type where there is no logo to show.
import type { Admits } from "@/lib/marketing/search/states/types";

export function Logo({
  college: { name, logo, shape },
}: {
  college: Pick<Admits, "name" | "logo" | "shape">;
}) {
  if (!logo || !shape) return <span className="st-name">{name}</span>;
  // every logo covers about the same area, so a wide one does not shout and a tall one does not whisper
  const wide = Math.min(190, Math.round(Math.sqrt(4600 * shape)));
  return (
    <>
      {["", "night/"].map((hour) => (
        // eslint-disable-next-line @next/next/no-img-element -- a small SVG, served as it is
        <img
          key={hour}
          className={hour ? "st-logo at-night" : "st-logo by-day"}
          src={`/site/schools/${hour}${logo}.svg`}
          alt={name}
          width={wide}
          height={Math.round(wide / shape)}
          style={{ "--wide": wide } as React.CSSProperties}
          loading="lazy"
          decoding="async"
        />
      ))}
    </>
  );
}
