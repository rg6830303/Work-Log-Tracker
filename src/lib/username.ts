/**
 * Supabase Auth identifies people by email, but this app signs in with a
 * plain username. That username is mapped onto an email address in
 * a fixed domain; nothing is ever sent to it, it is only an identifier.
 *
 * The domain must match the one used by supabase/provision-user.sql.
 */
export const USERNAME_DOMAIN =
  process.env.NEXT_PUBLIC_USERNAME_DOMAIN?.trim() || "worklogtracker.app";

/**
 * Turns whatever was typed into the identifier Supabase expects. An input
 * that already looks like an email is passed through, so an account created
 * with a real address still works.
 */
export function usernameToEmail(input: string): string {
  const value = input.trim().toLowerCase();
  if (!value) return "";
  if (value.includes("@")) return value;
  return `${value}@${USERNAME_DOMAIN}`;
}

/**
 * The display name for a signed-in user: their username, not the domain.
 *
 * The local part is returned exactly as stored. An earlier version
 * capitalised the first letter, which reads fine for a name but mangles
 * anything else — "rg6830303" became "Rg6830303", which is not what the
 * person types into the sign-in box.
 *
 * Prefer `displayName` below, which uses the username recorded at
 * provisioning time and so keeps the original casing.
 */
export function emailToUsername(email: string | null | undefined): string {
  if (!email) return "";
  const [local, domain] = email.split("@");
  if (domain === USERNAME_DOMAIN) return local;
  return email;
}

/**
 * What to show for the signed-in account. provision-user.sql records the
 * username in user metadata with its original casing, so that wins; the
 * email local part is the fallback for accounts created another way.
 */
export function displayName(user: {
  email?: string | null;
  user_metadata?: { username?: unknown } | null;
}): string {
  const fromMetadata = user.user_metadata?.username;
  if (typeof fromMetadata === "string" && fromMetadata.trim().length > 0) {
    return fromMetadata.trim();
  }
  return emailToUsername(user.email);
}

/** Usernames are letters, digits, dots, dashes and underscores. */
export function isValidUsername(input: string): boolean {
  const value = input.trim();
  if (value.includes("@")) return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
  return /^[A-Za-z0-9._-]{2,64}$/.test(value);
}
