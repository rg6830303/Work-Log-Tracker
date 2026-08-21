/**
 * Supabase Auth identifies people by email, but this app signs in with a
 * plain username ("Jake"). The username is mapped onto an email address in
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

/** The display name for a signed-in user: their username, not the domain. */
export function emailToUsername(email: string | null | undefined): string {
  if (!email) return "";
  const [local, domain] = email.split("@");
  if (domain === USERNAME_DOMAIN) {
    // Capitalise the stored lowercase local part for display.
    return local.charAt(0).toUpperCase() + local.slice(1);
  }
  return email;
}

/** Usernames are letters, digits, dots, dashes and underscores. */
export function isValidUsername(input: string): boolean {
  const value = input.trim();
  if (value.includes("@")) return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
  return /^[A-Za-z0-9._-]{2,64}$/.test(value);
}
