"use client";

// The last resort, shown only when the root layout itself fails, so no fonts, providers or site styles are there:
// the same words on the sky (components/lost/SkyNote.tsx), light or dark as the device is. An error that only
// means the page is older than the server (a deploy while it was open) reloads the page once instead
// (lib/deploy/useSkewReload.ts).
import { SkyNote } from "@/components/lost/SkyNote";
import { useSkewReload } from "@/lib/deploy/useSkewReload";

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
        {!reloading && (
          <SkyNote
            alert
            tone="device"
            title="Something went wrong on our side."
            text="The page didn't load. Try again, or come back in a minute."
          >
            <button type="button" onClick={() => reset()}>
              Try again
            </button>
            <a href="/">Go to the home page</a>
          </SkyNote>
        )}
      </body>
    </html>
  );
}
