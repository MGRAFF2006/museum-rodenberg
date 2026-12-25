/** Only the authenticated Express server and trusted migration CLI know this. */
export function requireServerSecret(secret: string | undefined): void {
  const expected = process.env.CONVEX_WRITE_SECRET;
  if (!expected || !secret || secret !== expected) {
    throw new Error("Content write authorization required");
  }
}

/**
 * Whether a session comes from a curator who logged in. Express signs it as
 * `expiry.passwordMark.signature` with the shared secret, see server/session.js.
 */
export async function isCurator(session: string | undefined): Promise<boolean> {
  if (!session) return false;
  const secret = process.env.CONVEX_WRITE_SECRET;
  const [expiry, passwordMark, signature, ...rest] = session.split(".");
  if (!secret || !signature || rest.length || !(Number(expiry) > Date.now())) return false;
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const signed = await crypto.subtle.sign("HMAC", key, encoder.encode(`session:${expiry}.${passwordMark}`));
  const expected = [...new Uint8Array(signed)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
  let difference = expected.length ^ signature.length;
  for (let i = 0; i < expected.length; i++) difference |= expected.charCodeAt(i) ^ signature.charCodeAt(i);
  return difference === 0;
}
