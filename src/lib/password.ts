/**
 * Password generation for the admin console.
 *
 * A password made here gets read off a screen, said out loud, or written on
 * something — so the alphabet leaves out the characters that go wrong when
 * a human is the transport: `l`/`I`/`1` and `O`/`0` look alike in most
 * fonts, and every symbol is gone so the whole thing survives being pasted
 * into a terminal, a SQL string or a login box unchanged.
 *
 * 57 characters at length 16 is about 93 bits of entropy, which is far more
 * than enough for a login that has no reset-by-email path.
 */
const ALPHABET = "abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export const PASSWORD_LENGTH = 16;

/** The shortest password the database will accept. Keep in step with schema.sql. */
export const MIN_PASSWORD_LENGTH = 8;

/**
 * Maps random bytes onto the alphabet, discarding the ones that would make
 * some characters likelier than others.
 *
 * 256 is not a multiple of 57, so simply taking `byte % 57` would favour
 * the first 28 letters. Bytes at or above the largest exact multiple are
 * thrown away instead, which costs a few extra bytes and keeps every
 * character equally likely.
 *
 * Separated from the generator below so it can be tested against a known
 * byte sequence rather than against chance.
 */
export function passwordFromBytes(bytes: Uint8Array, length: number): string {
  const limit = Math.floor(256 / ALPHABET.length) * ALPHABET.length;
  let out = "";

  for (const byte of bytes) {
    if (out.length >= length) break;
    if (byte >= limit) continue;
    out += ALPHABET[byte % ALPHABET.length];
  }

  return out;
}

/**
 * A fresh password. Runs in the browser, where the admin console needs it;
 * `crypto` is available on both sides in every runtime this app targets.
 */
export function generatePassword(length = PASSWORD_LENGTH): string {
  let out = "";

  // Rejection sampling means a draw can come up short. Loop until it does
  // not, rather than falling back to a biased mapping to fill the gap.
  while (out.length < length) {
    const bytes = new Uint8Array(length * 2);
    crypto.getRandomValues(bytes);
    out += passwordFromBytes(bytes, length - out.length);
  }

  return out;
}
