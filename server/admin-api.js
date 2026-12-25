import express from 'express';
import { ConvexHttpClient } from 'convex/browser';
import { makeFunctionReference } from 'convex/server';
import { uploadMedia, translate, validateAssets, deleteImage } from './api-handlers.js';
import { createSessions } from './session.js';

const CONTENT_WRITES = new Set([
  'artifacts:save', 'artifacts:remove', 'assets:save', 'assets:remove',
  'exhibitions:save', 'exhibitions:remove', 'exhibitions:setFeatured',
]);

/** The file goes after its library entry, because only the database can tell that nothing shows it. */
async function removeAsset(rootDir, args, write) {
  const asset = await write('assets:remove', args);
  if (!asset) return;
  const { assetId, name, alt, url, type } = asset;
  try {
    const { status, body } = deleteImage(rootDir, url);
    if (status !== 200) throw new Error(body.error);
  } catch (error) {
    await write('assets:save', { assetId, name, alt, url, type, onlyIfMissing: true }); // Lets the curator try again.
    throw error;
  }
}

/** The same password, session checks, and protected routes in production and Vite. */
export function createAdminApi(rootDir, env) {
  const router = express();
  const sessions = createSessions(env);
  const loginAttempts = new Map();
  let lastRemoval = Promise.resolve();
  const backendUrl = env.CONVEX_BACKEND_URL || env.CONVEX_SELF_HOSTED_URL;
  const client = backendUrl ? new ConvexHttpClient(backendUrl) : null;
  // Behind a proxy every visitor has its address, and ten wrong passwords would lock everybody out.
  // X-Forwarded-For can be made up, so it only counts for the stated number of own proxies.
  router.set('trust proxy', Number(env.TRUSTED_PROXIES) || 0);
  router.use('/login', (req, res, next) => {
    const now = Date.now();
    for (const [address, attempt] of loginAttempts) {
      if (now >= attempt.until) loginAttempts.delete(address);
    }
    const address = req.ip || 'unknown';
    let attempt = loginAttempts.get(address);
    if (!attempt && loginAttempts.size >= 1000) {
      return res.status(503).json({ error: 'Login temporarily unavailable' });
    }
    if (!attempt) {
      attempt = { count: 0, until: now + 15 * 60 * 1000 };
      loginAttempts.set(address, attempt);
    }
    if (attempt.count >= 10) {
      res.set('Retry-After', String(Math.ceil((attempt.until - now) / 1000)));
      return res.status(429).json({ error: 'Too many login attempts. Try again later.' });
    }
    attempt.count++;
    next();
  });
  router.use(express.json({ limit: '10mb' }));

  router.post('/login', (req, res) => {
    if (!sessions.isPassword(req.body?.password)) return res.status(401).json({ error: 'Invalid password' });
    loginAttempts.delete(req.ip || 'unknown');
    res.json({ token: sessions.create() });
  });
  const tokenOf = req => req.headers.authorization?.replace(/^Bearer /, '') ?? '';
  router.post('/logout', (req, res) => {
    sessions.end(tokenOf(req));
    res.json({ success: true });
  });
  router.use((req, res, next) => {
    if (!sessions.isValid(tokenOf(req))) return res.status(401).json({ error: 'Authentication required' });
    next();
  });

  router.post('/content-write', async (req, res) => {
    const { operation, args } = req.body || {};
    if (!CONTENT_WRITES.has(operation) || !args || typeof args !== 'object' || Array.isArray(args)) {
      return res.status(400).json({ error: 'Invalid content operation' });
    }
    if (!client || !env.CONVEX_WRITE_SECRET) {
      return res.status(503).json({ error: 'Content writes are not configured' });
    }
    const write = (name, values) => client.mutation(makeFunctionReference(name), {
      ...values, serverSecret: env.CONVEX_WRITE_SECRET,
    });
    try {
      if (operation === 'assets:remove') {
        // One after another: a second request must not take an entry for gone that is about to come back.
        lastRemoval = lastRemoval.catch(() => {}).then(() => removeAsset(rootDir, args, write));
        await lastRemoval;
        return res.json({ result: null });
      }
      const result = await write(operation, args);
      res.json({ result: result ?? null });
    } catch (error) {
      if (error?.data?.code === 'STALE_CONTENT') {
        return res.status(409).json({ error: 'Content changed. Reopen it before saving.', code: 'STALE_CONTENT' });
      }
      if (error?.data?.code === 'ASSET_IN_USE') {
        return res.status(409).json({ error: 'Asset is still in use', code: 'ASSET_IN_USE', usedBy: error.data.usedBy });
      }
      // Convex errors can include function arguments. Never echo or log credentials.
      res.status(502).json({ error: 'Failed to write content' });
    }
  });

  router.post('/upload-media', async (req, res) => {
    try { res.json(await uploadMedia(rootDir, req.headers, req)); }
    catch (error) {
      const status = [400, 413, 415].includes(error.status) ? error.status : 500;
      res.status(status).json({ error: status === 500 ? 'Failed to upload media' : error.message });
    }
  });
  router.post('/translate', async (req, res) => {
    try {
      const result = await translate(req.body, env.LIBRETRANSLATE_API_URL || 'http://localhost:5000/translate', env.LIBRETRANSLATE_API_KEY);
      res.status(result.status).json(result.body);
    } catch { res.status(500).json({ error: 'Failed to translate' }); }
  });
  router.post('/validate-assets', (req, res) => {
    const result = validateAssets(rootDir, req.body);
    res.status(result.status).json(result.body);
  });
  router.use((err, _req, res, _next) => {
    const status = [400, 413].includes(err.status) ? err.status : 500;
    res.status(status).json({ error: status === 413 ? 'Request body too large' : status === 400 ? 'Invalid request body' : 'Admin API request failed' });
  });
  return router;
}
