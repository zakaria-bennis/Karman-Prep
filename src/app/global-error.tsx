"use client";

// The last resort, shown only when the root layout itself fails (so no fonts, providers or site styles are
// available): the same screen as any page that failed (app/error.tsx), which carries its own styles. An
// error that only means the page is older than the server (a deploy while it was open) reloads the page
// once instead (lib/deploy/useSkewReload.ts).
import { Night } from "@/components/lost/Adrift";
import LateAdrift from "@/components/lost/LateAdrift";
import { useSkewReload } from "@/lib/deploy/useSkewReload";

const HOME = "Go to the home page";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const reloading = useSkewReload(error, "root layout");
  return (
    <html lang="en">
      <body>
        {reloading ? (
          <Night />
        ) : (
          <LateAdrift
            alert
            title="Something went wrong on our side."
            text="The page didn't load. Try again, or come back in a minute."
            home={HOME}
          >
            <button type="button" className="sp-go" onClick={() => reset()}>
              Try again
            </button>
            {/* A plain link, not next/link: the root layout failed, so a full reload is the point. */}
            <a href="/" className="sp-go">
              {HOME}
            </a>
          </LateAdrift>
        )}
      </body>
    </html>
  );
}
