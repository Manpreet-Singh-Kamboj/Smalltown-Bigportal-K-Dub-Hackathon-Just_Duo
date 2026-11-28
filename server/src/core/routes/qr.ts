import type { FastifyInstance } from 'fastify';
import QRCode from 'qrcode';
import { z } from 'zod';
import { optional } from '../../config';

const base = () => optional('PUBLIC_BASE_URL', 'http://localhost:5173').replace(/\/$/, '');

// Only our own public pages can be turned into a QR code, so this cannot be used to make a code for any web address.
const PATH = /^\/(business|board|events|community-connections\/experiences)\/[A-Za-z0-9_-]{1,100}$/;

/** QR codes for the paper side of town: window posters and flyers. Made here, no outside service. */
export async function qrRoutes(app: FastifyInstance) {
  app.get('/api/qr.svg', async (req, reply) => {
    const { path } = z.object({ path: z.string().regex(PATH) }).parse(req.query);
    // "src=qr" lets the business see, as a group, how many visits came from a printed code.
    const svg = await QRCode.toString(`${base()}${path}?src=qr`, { type: 'svg', margin: 1, errorCorrectionLevel: 'M', width: 400 });
    return reply.type('image/svg+xml').header('cache-control', 'public, max-age=86400').send(svg);
  });
}
