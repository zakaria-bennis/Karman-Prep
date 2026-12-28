// ============================================================
// POST /api/chat/upload   — multipart form-data: { file: File }
//
// Validates the file (image MIME, ≤5MB), uploads to the chat-media
// Supabase Storage bucket under `<clerk_id>/<uuid>.<ext>`, and
// returns a long-lived signed URL the client passes back as part
// of /api/chat/send's mediaUrls array.
//
// Bucket is private; clients can't read these URLs without the
// signature. Slack's auto-unfurl handles the inline-image render
// when the URL is posted to a channel.
// ============================================================

import { NextRequest, NextResponse } from "next/server";
import { safeAuth as auth } from "@/lib/auth/dev-auth";
import { createAdminClient } from "@/lib/supabase/server";
import { withinLimit } from "@/lib/security/rate-limit";
import { cleanPicture } from "@/lib/uploads/clean-picture";
import { bytesAreType } from "@/lib/uploads/image-bytes";

const MAX_BYTES = 5 * 1024 * 1024;
const ALLOWED_MIME = new Set(["image/png", "image/jpeg", "image/webp", "image/gif"]);
// HEIC (an iPhone's own format) is not taken here: the moderation check cannot look at it. The chat
// turns a HEIC into a JPEG on the student's device before it is uploaded (src/lib/chat/photo.ts).
const SIGNED_URL_TTL_SECONDS = 60 * 60 * 24 * 30; // 30 days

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
    return NextResponse.json(
      { error: `That photo is too big. Send one under ${Math.floor(MAX_BYTES / 1024 / 1024)} MB.` },
      { status: 400 }
    );
  }
  if (!ALLOWED_MIME.has(file.type)) {
    return NextResponse.json(
      { error: "Only photos can be sent here. Try a JPEG or PNG." },
      { status: 400 }
    );
  }

  const ext = extFor(file.type);
  const objectPath = `${userId}/${crypto.randomUUID()}.${ext}`;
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

  const supa = createAdminClient();
  const { error: upErr } = await supa.storage.from("chat-media").upload(objectPath, picture.bytes, {
    contentType: file.type,
    upsert: false,
  });
  if (upErr) {
    console.error("[api/chat/upload] upload failed:", upErr);
    return NextResponse.json(
      { error: "The photo didn't send. Try again in a minute." },
      { status: 500 }
    );
  }

  const { data: signed, error: sigErr } = await supa.storage
    .from("chat-media")
    .createSignedUrl(objectPath, SIGNED_URL_TTL_SECONDS);
  if (sigErr || !signed) {
    console.error("[api/chat/upload] sign failed:", sigErr);
    return NextResponse.json(
      { error: "The photo didn't send. Try again in a minute." },
      { status: 500 }
    );
  }

  return NextResponse.json({ url: signed.signedUrl, path: objectPath });
}
