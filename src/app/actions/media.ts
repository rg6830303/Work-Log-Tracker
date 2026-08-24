"use server";

import { revalidatePath } from "next/cache";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { textOrNull } from "@/lib/parse";

const BUCKET = "work-log-media";

function revalidateAll() {
  revalidatePath("/", "layout");
}

async function requireUserId(): Promise<string | null> {
  const supabase = createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return user?.id ?? null;
}

export type AttachResult = { error: string | null };

/**
 * Records a photo that the browser has already uploaded to storage.
 *
 * The file itself never passes through the server: the browser downsizes
 * it and puts it straight into the bucket with the signed-in user's own
 * session. That avoids the 1 MB body limit on Server Actions, and means a
 * 12 MB photo taken on site does not have to be relayed twice over a bad
 * signal.
 *
 * The path is checked against the caller's own user id before the row is
 * written. Storage policies already scope the bucket by folder, so a
 * forged path could not be read either way — this stops a bogus row being
 * created at all.
 */
export async function attachMedia(input: {
  storagePath: string;
  jobId?: string | null;
  expenseId?: string | null;
  mimeType?: string | null;
  sizeBytes?: number | null;
  caption?: string | null;
}): Promise<AttachResult> {
  const userId = await requireUserId();
  if (!userId) return { error: "Your session expired. Sign in again." };

  const path = String(input.storagePath ?? "").trim();
  if (!path) return { error: "That upload did not complete. Try again." };
  if (!path.startsWith(`${userId}/`)) {
    return { error: "That file does not belong to this account." };
  }

  const jobId = input.jobId ?? null;
  const expenseId = input.expenseId ?? null;
  if (Boolean(jobId) === Boolean(expenseId)) {
    return { error: "A photo must belong to either a job or an expense." };
  }

  const supabase = createSupabaseServerClient();
  const { error } = await supabase.from("media").insert({
    user_id: userId,
    job_id: jobId,
    expense_id: expenseId,
    storage_path: path,
    mime_type: input.mimeType ?? null,
    size_bytes: input.sizeBytes ?? null,
    caption: input.caption ?? null,
  });

  if (error) return { error: `Could not save the photo: ${error.message}` };

  revalidateAll();
  return { error: null };
}

/**
 * Removes a photo: the file from the bucket, then the row.
 *
 * That order matters. If the file delete fails, the row survives and the
 * photo still shows, which is a state you can retry from. Deleting the row
 * first would leave a file nothing points at and no way to find it again.
 */
export async function deleteMedia(formData: FormData): Promise<void> {
  const id = textOrNull(formData.get("id"));
  if (!id) return;

  const supabase = createSupabaseServerClient();

  const { data: row } = await supabase
    .from("media")
    .select("storage_path")
    .eq("id", id)
    .maybeSingle();

  if (row?.storage_path) {
    await supabase.storage.from(BUCKET).remove([row.storage_path]);
  }

  await supabase.from("media").delete().eq("id", id);
  revalidateAll();
}

/** Rename a photo, so "the leak behind the stack" beats "IMG_4471". */
export async function captionMedia(formData: FormData): Promise<void> {
  const id = textOrNull(formData.get("id"));
  if (!id) return;

  const supabase = createSupabaseServerClient();
  await supabase
    .from("media")
    .update({ caption: textOrNull(formData.get("caption")) })
    .eq("id", id);

  revalidateAll();
}
