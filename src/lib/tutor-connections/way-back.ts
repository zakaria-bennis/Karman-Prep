// Where a tutor lands after connecting Zoom or a calendar: Account, or the setup when that is where they pressed
// Connect. Only that one word is kept in the browser meanwhile; it decides nothing but the page.
import type { NextRequest, NextResponse } from "next/server";

const KEY = "kp-tutor-setup";
const PATH = "/api/tutor";

/** Pressed in the setup (?from=setup), or back from being pressed there. */
export const inSetup = (req: NextRequest) =>
  req.nextUrl.searchParams.get("from") === "setup" || req.cookies.get(KEY)?.value === "1";

/** Account's address, saying how it went; the setup's, open on this service, when that is where they were. */
export function landing(
  req: NextRequest,
  setup: string | false,
  said: { linked: string } | { calendar: string }
): URL {
  const to = new URL("/tutor?page=account", req.url);
  if (setup) to.searchParams.set("setup", setup);
  for (const [key, value] of Object.entries(said)) to.searchParams.set(key, value);
  return to;
}

/** Off to the sign-in: remembered for ten minutes, or forgotten when Account is where they were. */
export function keepPlace(req: NextRequest, res: NextResponse) {
  if (req.nextUrl.searchParams.get("from") !== "setup") return forgetPlace(res);
  res.cookies.set(KEY, "1", {
    httpOnly: true,
    secure: true,
    sameSite: "lax",
    maxAge: 600,
    path: PATH,
  });
}

export const forgetPlace = (res: NextResponse) =>
  void res.cookies.delete({ name: KEY, path: PATH });
