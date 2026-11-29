import fs from 'node:fs';
import path from 'node:path';
import Fastify from 'fastify';
import cookie from '@fastify/cookie';
import multipart from '@fastify/multipart';
import fastifyStatic from '@fastify/static';
import compress from '@fastify/compress';
import { ZodError } from 'zod';
import { WEB_DIST_DIR, isProd } from './config';
import { installAuth } from './platform/http';
import { AuthError } from './platform/auth/types';
import { ConflictError, RollbackError } from './platform/changelog';
import { StorageError } from './platform/storage/storage';
import { loadModules } from './platform/modules';
import { metaToHtml, resolveMeta } from './platform/meta';
import { seoRoutes } from './core/routes/seo';
import { qrRoutes } from './core/routes/qr';
import { mcpRoutes } from './core/routes/mcp';
import { homeRoutes } from './core/routes/home';
import { themeRoutes } from './core/routes/theme';
import { readTheme, registerThemeEntity } from './core/theme/store';
import { registerHomeLayoutEntity } from './core/home/layout';
import { authRoutes } from './core/routes/auth';
import { systemRoutes } from './core/routes/system';
import { ownerRoutes } from './core/routes/owner';
import { adminRoutes } from './core/routes/admin';
import { boardRoutes } from './core/routes/board';
import { profileRoutes } from './core/routes/profile';
import { registerProfileEntity } from './core/profile/store';
import { registerBoardEntities } from './core/board/store';
import { registerBoardQueueTypes } from './core/board/handlers';
import { registerCoreQueueTypes } from './core/queue/handlers';
import { businessRoutes } from './core/routes/businesses';
import { townRoutes } from './core/routes/town';
import { communityRoutes } from './core/routes/community';
import { registerBusinessEntity } from './core/businesses/store';
import { installRateLimit, installSpamGuard } from './core/abuse/guards';
import { registerUserStatusEntity } from './core/abuse/block';
import { registerPrivacyEntity } from './core/privacy/store';
import { privacyRoutes } from './core/routes/privacy';
import { captchaEnabled } from './platform/captcha/captcha';

export async function buildApp() {
  const app = Fastify({ logger: true, bodyLimit: 1024 * 1024, trustProxy: isProd() });

  // Smaller responses for slow connections: text, JSON and the app's JavaScript are sent compressed.
  await app.register(compress, { threshold: 1024 });
  await app.register(cookie);
  await app.register(multipart, { limits: { fileSize: 5 * 1024 * 1024, files: 1 } });
  installRateLimit(app);
  installAuth(app);
  installSpamGuard(app);
  if (isProd() && !captchaEnabled()) app.log.warn('TURNSTILE_SITE_KEY / TURNSTILE_SECRET_KEY are not set: sign-up has no "verify you are human" check');

  // One place that turns known errors into clean responses. Nothing leaks a stack trace.
  app.setErrorHandler((err, req, reply) => {
    if (err instanceof ZodError)
      return reply.code(400).send({ error: 'Invalid input', issues: err.issues.map((i) => ({ path: i.path, message: i.message })) });
    if (err instanceof AuthError || err instanceof RollbackError || err instanceof StorageError)
      return reply.code(err.status).send({ error: err.message });
    if (err instanceof ConflictError)
      return reply.code(409).send({ error: err.message, details: err.details });
    const status = (err as { statusCode?: number }).statusCode ?? 500;
    if (status >= 500) req.log.error(err);
    return reply.code(status).send({ error: status >= 500 ? 'Something went wrong' : (err as Error).message });
  });

  await app.register(authRoutes);
  await app.register(profileRoutes);
  await app.register(systemRoutes);
  await app.register(townRoutes);
  await app.register(communityRoutes);
  registerBusinessEntity();
  registerCoreQueueTypes();
  registerBoardEntities();
  registerProfileEntity();
  registerUserStatusEntity();
  registerPrivacyEntity();
  registerHomeLayoutEntity();
  registerThemeEntity();
  registerBoardQueueTypes();
  await app.register(businessRoutes);
  await app.register(ownerRoutes);
  await app.register(adminRoutes);
  await app.register(boardRoutes);
  await app.register(seoRoutes);
  await app.register(qrRoutes);
  await app.register(mcpRoutes);
  await app.register(homeRoutes);
  await app.register(themeRoutes);
  await app.register(privacyRoutes);
  await loadModules(app);

  // In production Fastify also serves the built React app, with server-side page metadata.
  const indexFile = path.join(WEB_DIST_DIR, 'index.html');
  if (isProd() && fs.existsSync(indexFile)) {
    await app.register(fastifyStatic, {
      root: WEB_DIST_DIR,
      index: false,
      wildcard: false,
      // Files in /assets have a fingerprint in their name, so a browser can keep them for a year.
      // Everything else (like sw.js) is checked every time so a new version is picked up.
      setHeaders(res, filePath) {
        const long = filePath.includes(`${path.sep}assets${path.sep}`);
        const photo = filePath.includes(`${path.sep}town-photos${path.sep}`);
        res.setHeader('cache-control', long ? 'public, max-age=31536000, immutable' : photo ? 'public, max-age=604800' : 'no-cache');
      },
    });
    const template = fs.readFileSync(indexFile, 'utf8');

    app.setNotFoundHandler(async (req, reply) => {
      if (req.method !== 'GET' || req.url.startsWith('/api/'))
        return reply.code(404).send({ error: 'Not found' });
      const meta = await resolveMeta(req.url).catch(() => null);
      // A page with its own metadata replaces the default <title> instead of adding a second one.
      const html = meta
        ? template.replace(/<title>.*?<\/title>/, '').replace('<!--SERVER_META-->', metaToHtml(meta)).replace('<!--SERVER_BODY-->', meta.bodyHtml ?? '')
        : template.replace('<!--SERVER_META-->', '').replace('<!--SERVER_BODY-->', '');
      // The saved site design is in the page itself, so it never flashes the wrong look first.
      const { css } = await readTheme();
      return reply.type('text/html').header('cache-control', 'no-cache').send(html.replace('</head>', `<style id="site-theme">${css}</style></head>`));
    });
  } else {
    app.setNotFoundHandler((_req, reply) => reply.code(404).send({ error: 'Not found' }));
  }

  return app;
}
