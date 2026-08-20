/**
 * Lenient parsing for the two fields people type fastest and messiest:
 * hours and money. Shared by the server actions and the live preview in
 * the job form so both agree on what a given string means.
 */

/**
 * Accepts `7`, `7.5`, `7:30`, `7h30m`, `7 hr 30 min`, `90m`.
 * Returns null when the input cannot be read as a duration.
 */
export function parseHoursInput(raw: string): number | null {
  const value = raw.trim().toLowerCase();
  if (!value) return 0;

  // 7:30
  const clock = value.match(/^(\d+):([0-5]?\d)$/);
  if (clock) {
    const h = Number(clock[1]);
    const m = Number(clock[2]);
    return round2(h + m / 60);
  }

  // 7h 30m / 7 hr 30 min / 7h / 45m
  const compound = value.match(
    /^(?:(\d+(?:\.\d+)?)\s*(?:h|hr|hrs|hour|hours))?\s*(?:(\d+(?:\.\d+)?)\s*(?:m|min|mins|minute|minutes))?$/,
  );
  if (compound && (compound[1] || compound[2])) {
    const h = Number(compound[1] ?? 0);
    const m = Number(compound[2] ?? 0);
    return round2(h + m / 60);
  }

  // Plain decimal
  const plain = Number(value.replace(/[^0-9.]/g, ""));
  if (!Number.isFinite(plain)) return null;
  if (!/^\d*\.?\d+$/.test(value.replace(/\s/g, ""))) return null;
  return round2(plain);
}

/** Accepts `$1,250.00`, `1250`, `1,250.5`. Returns null when unreadable. */
export function parseMoneyInput(raw: string): number | null {
  const value = raw.trim();
  if (!value) return 0;
  const cleaned = value.replace(/[$,\s]/g, "");
  if (!/^-?\d*\.?\d+$/.test(cleaned)) return null;
  const n = Number(cleaned);
  if (!Number.isFinite(n)) return null;
  return round2(n);
}

export function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

/** Trims to null so empty text fields do not store empty strings. */
export function textOrNull(raw: FormDataEntryValue | null): string | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  return trimmed.length ? trimmed : null;
}
