"use client";

import { useEffect, useRef, useState } from "react";
import { CheckIcon } from "@/components/icons";

/**
 * The SQL, with a button that puts all of it on the clipboard.
 *
 * Selecting 250 lines by hand on a phone is the kind of friction that stops
 * a setup dead, so the copy button is the point of this component; the
 * visible text is there so you can see what you are about to run.
 */
export function CopySql({ sql }: { sql: string }) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  async function copy() {
    if (timer.current) clearTimeout(timer.current);
    try {
      // navigator.clipboard needs a secure context; fall back to the old
      // execCommand path so this still works over plain http.
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(sql);
      } else {
        const area = document.createElement("textarea");
        area.value = sql;
        area.style.position = "fixed";
        area.style.opacity = "0";
        document.body.appendChild(area);
        area.select();
        document.execCommand("copy");
        document.body.removeChild(area);
      }
      setState("copied");
    } catch {
      setState("failed");
    }
    timer.current = setTimeout(() => setState("idle"), 2500);
  }

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <button type="button" onClick={copy} className="btn btn-primary">
          {state === "copied" ? (
            <>
              <CheckIcon className="h-4 w-4" /> Copied
            </>
          ) : (
            "Copy the SQL"
          )}
        </button>
        <span className="muted text-xs">
          {sql.split("\n").length} lines
        </span>
        {state === "failed" && (
          <span className="text-xs" style={{ color: "rgb(var(--danger))" }}>
            Could not reach the clipboard — select the text below instead.
          </span>
        )}
      </div>

      <pre
        className="max-h-72 overflow-auto rounded-lg border p-3 text-[11px] leading-relaxed"
        style={{
          backgroundColor: "rgb(var(--surface-2))",
          borderColor: "rgb(var(--border))",
        }}
      >
        <code>{sql}</code>
      </pre>
    </div>
  );
}
