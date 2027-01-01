// ============================================================
// Supabase queries — Per-node textbook + video content
// Admin-only. Students read these via the same server side
// (fallback to curriculum.ts defaults when no row exists).
// ============================================================

import { wouldWipe } from "@/lib/admin/changed";
import { createAdminClient } from "@/lib/supabase/server";
import type { NodeContent } from "@/types/quiz";

export async function fetchNodeContent(nodeId: string): Promise<NodeContent | null> {
  const supabase = createAdminClient();
  const { data } = await supabase
    .from("node_content")
    .select("*")
    .eq("node_id", nodeId)
    .maybeSingle();
  return data;
}

export async function fetchAllNodeContent(): Promise<NodeContent[]> {
  const supabase = createAdminClient();
  const { data, error } = await supabase.from("node_content").select("*");
  if (error) throw error;
  return data ?? [];
}

/** Saves a lesson's page; false when one was saved since `was` was opened, and nothing is written then. */
export async function saveTextbook(
  nodeId: string,
  { textbook, was }: { textbook: string; was: string },
  updatedBy: string
): Promise<boolean> {
  const supabase = createAdminClient();
  const { data: row, error: unread } = await supabase
    .from("node_content")
    .select("textbook_content, updated_at")
    .eq("node_id", nodeId)
    .maybeSingle();
  if (unread) throw unread;
  // none saved yet: what he opened is the lesson's own first text
  if (row && row.textbook_content !== null && wouldWipe(was, row.textbook_content, textbook))
    return false;
  const next = {
    textbook_content: textbook,
    updated_by: updatedBy,
    updated_at: new Date().toISOString(),
  };
  if (!row) {
    const { error } = await supabase.from("node_content").insert({ node_id: nodeId, ...next });
    // 23505: another window saved the first one in the meantime
    if (error && error.code !== "23505") throw error;
    return !error;
  }
  // one saved between the read above and this write is not wiped either
  const write = supabase.from("node_content").update(next).eq("node_id", nodeId);
  const { data, error } = await (
    row.updated_at ? write.eq("updated_at", row.updated_at) : write
  ).select("node_id");
  if (error) throw error;
  return !!data?.length;
}

export async function upsertVideoURL(
  nodeId: string,
  videoUrl: string | null,
  durationSeconds: number | null,
  updatedBy: string
): Promise<void> {
  const supabase = createAdminClient();
  const { error } = await supabase.from("node_content").upsert({
    node_id: nodeId,
    video_url: videoUrl,
    video_duration_seconds: durationSeconds,
    updated_by: updatedBy,
    updated_at: new Date().toISOString(),
  });
  if (error) throw error;
}

/**
 * Upload a video file to the `node-videos` bucket and record the public
 * URL on the node_content row. Returns the resulting public URL.
 */
export async function uploadVideoFile(
  nodeId: string,
  fileName: string,
  fileBytes: ArrayBuffer,
  contentType: string,
  updatedBy: string
): Promise<{ publicUrl: string; storagePath: string }> {
  const supabase = createAdminClient();
  const ext = fileName.split(".").pop()?.toLowerCase() ?? "mp4";
  const safeName = fileName.replace(/[^a-zA-Z0-9._-]/g, "_");
  const storagePath = `${nodeId}/${Date.now()}-${safeName}`;

  const { error: uploadErr } = await supabase.storage
    .from("node-videos")
    .upload(storagePath, fileBytes, {
      contentType,
      cacheControl: "3600",
      upsert: false,
    });
  if (uploadErr) throw uploadErr;

  const { data: pub } = supabase.storage.from("node-videos").getPublicUrl(storagePath);
  const publicUrl = pub.publicUrl;

  const { error: upsertErr } = await supabase.from("node_content").upsert({
    node_id: nodeId,
    video_url: publicUrl,
    video_storage_path: storagePath,
    updated_by: updatedBy,
    updated_at: new Date().toISOString(),
  });
  if (upsertErr) throw upsertErr;

  return { publicUrl, storagePath };

  // `ext` is here for future format-specific handling; silence the lint.
  void ext;
}

export async function deleteVideo(
  nodeId: string,
  storagePath: string | null,
  updatedBy: string
): Promise<void> {
  const supabase = createAdminClient();

  if (storagePath) {
    await supabase.storage.from("node-videos").remove([storagePath]);
  }

  await supabase.from("node_content").upsert({
    node_id: nodeId,
    video_url: null,
    video_storage_path: null,
    video_duration_seconds: null,
    updated_by: updatedBy,
    updated_at: new Date().toISOString(),
  });
}
