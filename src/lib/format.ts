/** Display helpers. All money is USD, all hours are decimal hours. */

const currency = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 2,
});

const currencyCompact = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});

export function money(value: number | null | undefined): string {
  return currency.format(Number(value ?? 0));
}

export function moneyShort(value: number | null | undefined): string {
  const n = Number(value ?? 0);
  return Number.isInteger(n) ? currencyCompact.format(n) : currency.format(n);
}

export function hours(value: number | null | undefined): string {
  const n = Number(value ?? 0);
  const rounded = Math.round(n * 100) / 100;
  return `${rounded % 1 === 0 ? rounded.toFixed(0) : rounded.toFixed(2)} hr`;
}

export function hoursNumber(value: number | null | undefined): string {
  const n = Math.round(Number(value ?? 0) * 100) / 100;
  return n % 1 === 0 ? n.toFixed(0) : n.toFixed(2);
}

/** Dollars per hour, or null when no hours were logged. */
export function rate(amount: number, hrs: number): number | null {
  if (!hrs || hrs <= 0) return null;
  return amount / hrs;
}

export function rateLabel(amount: number, hrs: number): string {
  const r = rate(amount, hrs);
  return r === null ? "—" : `${money(r)}/hr`;
}

export function plural(count: number, one: string, many = `${one}s`): string {
  return `${count} ${count === 1 ? one : many}`;
}

export function initials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter((part) => /^[\p{L}\p{N}]/u.test(part))
    .slice(0, 2);
  return parts.map((part) => part[0]!.toUpperCase()).join("") || "?";
}
