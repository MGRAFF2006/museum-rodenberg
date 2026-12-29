import crypto from 'node:crypto';

const SESSION_TTL_MS = 24 * 60 * 60 * 1000;
const isEqual = (text, expected) => {
  const [a, b] = [Buffer.from(text), Buffer.from(expected)];
  return a.length === b.length && crypto.timingSafeEqual(a, b);
};

/**
 * Sessions are signed instead of stored, so a restart logs nobody out and Convex can
 * check them too (convex/auth.ts). A new password ends all of them.
 */
export function createSessions({ ADMIN_PASSWORD, CONVEX_WRITE_SECRET }) {
  const secret = CONVEX_WRITE_SECRET || crypto.randomBytes(32);
  const sign = text => crypto.createHmac('sha256', secret).update(text).digest('hex');
  const passwordMark = sign(`password:${ADMIN_PASSWORD}`).slice(0, 16);
  const loggedOut = new Map(); // Only until the next restart; they expire within a day anyway.

  const isValid = token => {
    const [expiry, mark, signature, ...rest] = token.split('.');
    return rest.length === 0 && !!signature && isEqual(signature, sign(`session:${expiry}.${mark}`))
      && mark === passwordMark && Number(expiry) > Date.now() && !loggedOut.has(token);
  };
  return {
    isPassword: password => !!ADMIN_PASSWORD && typeof password === 'string' && isEqual(sign(password), sign(ADMIN_PASSWORD)),
    create: () => {
      const payload = `${Date.now() + SESSION_TTL_MS}.${passwordMark}`;
      return `${payload}.${sign(`session:${payload}`)}`;
    },
    isValid,
    end: token => {
      for (const [old, expiry] of loggedOut) if (Date.now() >= expiry) loggedOut.delete(old);
      if (isValid(token)) loggedOut.set(token, Number(token.split('.')[0]));
    },
  };
}
