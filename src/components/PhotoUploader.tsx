"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { CameraIcon } from "@/components/icons";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { attachMedia } from "@/app/actions/media";

/** Longest edge, in pixels, that a photo is stored at. */
const MAX_EDGE = 1600;
const JPEG_QUALITY = 0.82;
const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

/**
 * Shrinks a photo in the browser before it is uploaded.
 *
 * A modern phone camera produces 4–12 MB per shot. Nothing in this app
 * ever displays one bigger than a phone screen, so sending the original
 * would mean a long wait on a bad signal and a storage bill for pixels
 * nobody looks at. 1600px on the long edge is still plenty to zoom into a
 * serial number or read a receipt.
 *
 * Returns the original file untouched if it is not an image, or if the
 * browser cannot do the conversion — better a slow upload than none.
 */
async function downscale(file: File): Promise<{ blob: Blob; ext: string }> {
  if (!file.type.startsWith("image/")) {
    return { blob: file, ext: extensionFor(file) };
  }

  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));

    // Already small enough — re-encoding would only lose quality.
    if (scale === 1 && file.size <= 1_500_000) {
      bitmap.close();
      return { blob: file, ext: extensionFor(file) };
    }

    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);

    const context = canvas.getContext("2d");
    if (!context) {
      bitmap.close();
      return { blob: file, ext: extensionFor(file) };
    }

    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", JPEG_QUALITY),
    );

    if (!blob) return { blob: file, ext: extensionFor(file) };
    return { blob, ext: "jpg" };
  } catch {
    return { blob: file, ext: extensionFor(file) };
  }
}

function extensionFor(file: File): string {
  const fromName = file.name.split(".").pop();
  if (fromName && fromName.length <= 5) return fromName.toLowerCase();
  if (file.type === "application/pdf") return "pdf";
  return "jpg";
}

export function PhotoUploader({
  supabaseUrl,
  supabaseAnonKey,
  jobId,
  expenseId,
  label = "Add photos",
}: {
  supabaseUrl: string;
  supabaseAnonKey: string;
  jobId?: string;
  expenseId?: string;
  label?: string;
}) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function handleFiles(files: FileList | null) {
    if (!files || !files.length) return;

    setBusy(true);
    setError(null);

    try {
      const supabase = createSupabaseBrowserClient(supabaseUrl, supabaseAnonKey);
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        setError("Your session expired. Sign in again.");
        return;
      }

      const folder = jobId ?? expenseId ?? "loose";
      let done = 0;

      for (const file of Array.from(files)) {
        done += 1;
        setProgress(`Uploading ${done} of ${files.length}…`);

        const { blob, ext } = await downscale(file);

        if (blob.size > MAX_UPLOAD_BYTES) {
          setError(`"${file.name}" is too big even after shrinking. Skipped.`);
          continue;
        }

        // The first path segment is the user id — that is what the storage
        // policies check, so a file can only ever land in your own folder.
        const key = `${user.id}/${folder}/${crypto.randomUUID()}.${ext}`;

        const { error: uploadError } = await supabase.storage
          .from("work-log-media")
          .upload(key, blob, {
            contentType: blob.type || file.type || "image/jpeg",
            upsert: false,
          });

        if (uploadError) {
          setError(`Could not upload "${file.name}": ${uploadError.message}`);
          continue;
        }

        const result = await attachMedia({
          storagePath: key,
          jobId: jobId ?? null,
          expenseId: expenseId ?? null,
          mimeType: blob.type || file.type || null,
          sizeBytes: blob.size,
          caption: null,
        });

        if (result.error) {
          setError(result.error);
          // The row failed but the file is up there. Clean it back off so
          // the bucket does not fill with files nothing points at.
          await supabase.storage.from("work-log-media").remove([key]);
        }
      }

      router.refresh();
    } catch (caught) {
      setError(
        caught instanceof Error ? caught.message : "That upload did not work.",
      );
    } finally {
      setBusy(false);
      setProgress("");
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  return (
    <div className="space-y-2">
      <input
        ref={inputRef}
        type="file"
        accept="image/*,application/pdf"
        multiple
        className="hidden"
        onChange={(event) => void handleFiles(event.target.files)}
      />

      <button
        type="button"
        className="btn btn-sm"
        disabled={busy}
        onClick={() => inputRef.current?.click()}
      >
        <CameraIcon className="h-4 w-4" />
        {busy ? (progress || "Uploading…") : label}
      </button>

      {error && (
        <p
          role="alert"
          className="rounded-lg px-3 py-2 text-sm font-medium"
          style={{
            backgroundColor: "rgb(var(--danger-soft))",
            color: "rgb(var(--danger))",
          }}
        >
          {error}
        </p>
      )}
    </div>
  );
}
