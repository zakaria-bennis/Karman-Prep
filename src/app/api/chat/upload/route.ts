// ============================================================
// POST /api/chat/upload   — multipart form-data: { file: File }
//
// Validates the file (image MIME, ≤5MB), uploads to the chat-media
// Supabase Storage bucket under `<folder>/<uuid>.<ext>` (own-picture.ts), and
// returns its path, with a short link that opens it, for the
// client to pass back in /api/chat/send's mediaUrls array.
//
// Bucket is private. The message keeps the path, and a link is
// signed each time it is read (src/lib/chat/pictures.ts).
// ============================================================

import { NextRequest, NextResponse } from "next/server";
import { safeAuth as auth } from "@/lib/auth/dev-auth";
import { PICTURE_LINK_SECONDS } from "@/lib/chat/media";
import { pictureFolder } from "@/lib/chat/own-picture";
import { fetchUserIdAndRole } from "@/lib/supabase/queries/admin";
import { createAdminClient } from "@/lib/supabase/server";
import { hasChat } from "@/lib/chat/extras";
import { classTutorChatClosed } from "@/lib/chat/refunded";
import { CHAT_CLOSED } from "@/lib/chat/shared";
import { takeAsk } from "@/lib/question-ask/limit";
import { withinLimit } from "@/lib/security/rate-limit";
import { cleanPicture } from "@/lib/uploads/clean-picture";
import { bytesAreType } from "@/lib/uploads/image-bytes";

const MAX_BYTES = 5 * 1024 * 1024;
/** The form around the file adds a little. */
const MAX_BODY = MAX_BYTES + 100 * 1024;
/** Photos in a day: a student's, and those of a tutor who answers a whole class. */
const PHOTOS_A_DAY = { student: 60, team: 300 };
const tooBig = (status: number) =>
  NextResponse.json(
    { error: `That photo is too big. Send one under ${MAX_BYTES / 1024 / 1024} MB.` },
    { status }
  );
const ALLOWED_MIME = new Set(["image/png", "image/jpeg", "image/webp", "image/gif"]);
// HEIC (an iPhone's own format) is not taken here: the moderation check cannot look at it. The chat
// turns a HEIC into a JPEG on the student's device before it is uploaded (src/lib/chat/photo.ts).

function extFor(mime: string): string {
  switch (mime) {
    case "image/png":
      return "png";
    case "image/jpeg":
      return "jpg";
    case "image/webp":
      return "webp";
    case "image/gif":
      return "gif";
    default:
      return "bin";
  }
}

export async function POST(req: NextRequest) {
  const { userId } = await auth();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  // every photo is checked by a moderation model
  if (!(await withinLimit("ai", userId)))
    return NextResponse.json({ error: "Too many photos. Wait a minute." }, { status: 429 });

  // refused before it is read
  if (Number(req.headers.get("content-length") ?? 0) > MAX_BODY) return tooBig(413);
  const caller = await fetchUserIdAndRole(userId);
  const may = caller && (await hasChat(caller).catch(() => null));
  if (may === null && caller)
    return NextResponse.json(
      { error: "The photo didn't send. Try again in a minute." },
      { status: 503 }
    );
  if (!caller || !may) {
    const closed = !!caller && (await classTutorChatClosed(caller.id).catch(() => false));
    return NextResponse.json(
      { error: closed ? CHAT_CLOSED : "You have no chat to send a photo to." },
      { status: 403 }
    );
  }

  const form = await req.formData().catch(() => null);
  if (!form) return NextResponse.json({ error: "Expected multipart/form-data" }, { status: 400 });

  const file = form.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Missing file field" }, { status: 400 });
  }
  if (file.size === 0) {
    return NextResponse.json({ error: "Empty file" }, { status: 400 });
  }
  if (file.size > MAX_BYTES) {
    return tooBig(400);
  }
  if (!ALLOWED_MIME.has(file.type)) {
    return NextResponse.json(
      { error: "Only photos can be sent here. Try a JPEG or PNG." },
      { status: 400 }
    );
  }

  const ext = extFor(file.type);
  const objectPath = `${pictureFolder(userId)}/${crypto.randomUUID()}.${ext}`;
  const buffer = Buffer.from(await file.arrayBuffer());
  if (!bytesAreType(buffer, file.type)) {
    return NextResponse.json(
      { error: "That file isn't the image it says it is." },
      { status: 400 }
    );
  }
  const picture = cleanPicture(buffer);
  if (!picture.ok)
    return NextResponse.json(
      {
        error:
          picture.why === "moving"
            ? "Moving pictures can't be sent here. Send a photo that holds still."
            : "That photo couldn't be read. Try taking a screenshot of it and sending that.",
      },
      { status: 400 }
    );

  const team = caller.role === "tutor" || caller.role === "admin";
  const place = await takeAsk(`photo:${userId}`, PHOTOS_A_DAY[team ? "team" : "student"]);
  if (!place.ok)
    return place.why === "limit"
      ? NextResponse.json(
          { error: "That's all the photos for today. You can send more tomorrow." },
          { status: 429 }
        )
      : NextResponse.json(
          { error: "The photo didn't send. Try again in a minute." },
          { status: 503 }
        );

  const supa = createAdminClient();
  const { error: upErr } = await supa.storage.from("chat-media").upload(objectPath, picture.bytes, {
    contentType: file.type,
    upsert: false,
  });
  if (upErr) {
    console.error("[api/chat/upload] upload failed:", upErr);
    await place.giveBack();
    return NextResponse.json(
      { error: "The photo didn't send. Try again in a minute." },
      { status: 500 }
    );
  }

  const { data: signed, error: sigErr } = await supa.storage
    .from("chat-media")
    .createSignedUrl(objectPath, PICTURE_LINK_SECONDS);
  if (sigErr || !signed) {
    console.error("[api/chat/upload] sign failed:", sigErr);
    return NextResponse.json(
      { error: "The photo didn't send. Try again in a minute." },
      { status: 500 }
    );
  }

  return NextResponse.json({ url: signed.signedUrl, path: objectPath });
}
