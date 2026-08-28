"use client";

import { deleteMedia } from "@/lib/mutations";
import { ConfirmSubmit } from "@/components/forms";
import { ActionForm } from "@/components/ActionForm";
import { CameraIcon } from "@/components/icons";
import { stagger } from "@/lib/motion";
import type { MediaWithUrl } from "@/lib/types";

/**
 * The photos hanging off a job or an expense.
 *
 * Plain `<img>` rather than `next/image` on purpose: these are private
 * files behind signed URLs that change on every render, so the image
 * optimiser would cache under a key that is stale the moment it is
 * written, and would need the Supabase host allow-listed as a remote
 * pattern for no benefit.
 */
export function PhotoStrip({ media }: { media: MediaWithUrl[] }) {
  if (!media.length) {
    return (
      <p className="muted flex items-center gap-2 text-sm">
        <CameraIcon className="h-4 w-4" />
        No photos yet.
      </p>
    );
  }

  return (
    <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
      {media.map((item, index) => {
        const isPdf = item.mime_type === "application/pdf";

        return (
          <li
            key={item.id}
            className="card anim-fade-up stagger-fast group relative overflow-hidden"
            style={stagger(index)}
          >
            {item.url ? (
              <a
                href={item.url}
                target="_blank"
                rel="noreferrer"
                className="block"
                title={item.caption ?? "Open full size"}
              >
                {isPdf ? (
                  <span className="flex aspect-[4/3] items-center justify-center text-sm font-semibold">
                    PDF receipt
                  </span>
                ) : (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={item.url}
                    alt={item.caption ?? "Job photo"}
                    loading="lazy"
                    className="aspect-[4/3] w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                  />
                )}
              </a>
            ) : (
              <span className="muted flex aspect-[4/3] items-center justify-center text-xs">
                Link expired — reload the page
              </span>
            )}

            {item.caption && (
              <p className="truncate px-2 py-1.5 text-xs font-medium">
                {item.caption}
              </p>
            )}

            <ActionForm
              action={deleteMedia}
              className="absolute right-1.5 top-1.5 opacity-0 transition-opacity focus-within:opacity-100 group-hover:opacity-100"
            >
              <input type="hidden" name="id" value={item.id} />
              <ConfirmSubmit
                className="btn btn-sm btn-danger"
                pendingLabel="…"
                message="Delete this photo for good?"
              >
                Delete
              </ConfirmSubmit>
            </ActionForm>
          </li>
        );
      })}
    </ul>
  );
}
