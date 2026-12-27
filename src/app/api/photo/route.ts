// ============================================================
// Where a phone that scanned a student's code sends the photo of their paper work
// (src/lib/quiz/check-work/by-phone.ts). No account: the code, in a header so no log holds it, is the
// credential. It takes one photo, for one question of one student.
//   GET    the code is still good, and the computer is told that the phone is there
//   POST   the photo, a small JPEG; answers once it has been read. It is never kept
// ============================================================
import { NextResponse } from "next/server";
import {
  PHOTO_BYTES,
  phoneOpened,
  photoFrom,
  type PhoneSaid,
} from "@/lib/quiz/check-work/by-phone";
import { clientIp, withinLimit } from "@/lib/security/rate-limit";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const answer = (said: PhoneSaid, status = 200) =>
  NextResponse.json(said, { status, headers: { "Cache-Control": "private, no-store" } });
const codeOf = (req: Request) => req.headers.get("x-photo-code") ?? "";
const failed = (error: unknown) => {
  console.error("[photo]", error instanceof Error ? error.name : "unknown");
  return answer({ state: "again" }, 500);
};

export async function GET(req: Request) {
  try {
    if (!(await withinLimit("ai", clientIp(req.headers)))) return answer({ state: "again" }, 429);
    return answer(await phoneOpened(codeOf(req)));
  } catch (error) {
    return failed(error);
  }
}

export async function POST(req: Request) {
  // refused before it is read
  if (Number(req.headers.get("content-length") ?? 0) > PHOTO_BYTES)
    return answer({ state: "again" }, 413);
  try {
    if (!(await withinLimit("ai", clientIp(req.headers)))) return answer({ state: "again" }, 429);
    const jpeg = new Uint8Array(await req.arrayBuffer());
    if (jpeg.length > PHOTO_BYTES || jpeg[0] !== 0xff || jpeg[1] !== 0xd8)
      return answer({ state: "again" }, 400);
    return answer(await photoFrom(codeOf(req), jpeg));
  } catch (error) {
    return failed(error);
  }
}
