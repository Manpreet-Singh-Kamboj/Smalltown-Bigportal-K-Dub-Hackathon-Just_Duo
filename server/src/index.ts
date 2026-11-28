import { buildApp } from './app';
import { optional } from './config';

const app = await buildApp();
const port = Number(optional('PORT', '3000'));

try {
  await app.listen({ port, host: '0.0.0.0' });
} catch (err) {
  app.log.error(err);
  process.exit(1);
}
