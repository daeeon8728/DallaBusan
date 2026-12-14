import { registerPromotionRoutes } from './routes/promotions.js';
import type { PromotionService } from './services/promotions.js';
import type { ParkingDirectoryService } from './services/parking-directory.js';
import { registerParkingDirectoryRoutes } from './routes/parking-directory.js';
import type { GuideService } from './services/guides.js';
import { registerGuideRoutes } from './routes/guides.js';
import { registerExchangeRoutes } from './routes/exchange.js';
import type { ExchangeService } from './services/exchange.js';
import Fastify, { LogController } from 'fastify';
import { extname } from 'node:path';
import type { HealthResponse } from '@trip-fit/domain';
import type { ServerConfig } from './config/env.js';
import type { CatalogService } from './services/catalog.js';
import { registerCatalogRoutes } from './routes/places.js';
import type { OfferService } from './services/offers.js';
import { registerOfferRoutes } from './routes/offers.js';
import type { DestinationService } from './services/destinations.js';
import { registerDestinationRoutes } from './routes/destinations.js';

const TRACKING_QUERY_KEYS = new Set([
  'mcp_token', 'fbclid', 'gclid', 'dclid', 'ttclid', 'msclkid', 'igshid',
  'twclid', 'li_fat_id', 'mc_eid', 'vero_id', 'oly_anon_id', 'oly_enc_id',
  '_ga', '_gl', 'ref_src', 'ref_url', 'srsltid', 'gad_source', 'gbraid',
  'wbraid', 'epik',
]);
function isTrackingQueryKey(key: string) {
  const normalized = key.toLowerCase();
  return TRACKING_QUERY_KEYS.has(normalized) || normalized.startsWith('utm_');
}

export function buildApp(config: ServerConfig, webRoot?: string, catalog?: CatalogService, offers?: OfferService, destinations?: DestinationService, guides?: GuideService, parking?: ParkingDirectoryService, exchange?: ExchangeService, promotions?: PromotionService) {
  const app = Fastify({
    logger: config.NODE_ENV !== 'test',
    logController: new LogController({ disableRequestLogging: true }),
  });

  // Ignore marketing/attribution parameters before route validation so strict API
  // query schemas accept Manychat, Instagram, and ad-platform landing URLs.
  app.addHook('preValidation', async (request) => {
    if (!request.url.startsWith('/api/')) return;
    const query = request.query;
    if (!query || typeof query !== 'object' || Array.isArray(query)) return;
    const params = query as Record<string, unknown>;
    for (const key of Object.keys(params)) {
      if (isTrackingQueryKey(key)) delete params[key];
    }
  });

  app.addHook('onSend', async (_request, reply) => {
    reply.header('X-Content-Type-Options', 'nosniff');
  });

  app.get('/api/health', async (): Promise<HealthResponse> => ({
    status: 'ok', service: 'trip-fit-api', stage: 1,
  }));

  registerExchangeRoutes(app, exchange);
  if (promotions) registerPromotionRoutes(app,promotions);
  if (catalog) registerCatalogRoutes(app, catalog);
  if (offers) registerOfferRoutes(app, offers, destinations);
  if (destinations) registerDestinationRoutes(app, destinations);
  if (guides) registerGuideRoutes(app, guides);
  if (parking) registerParkingDirectoryRoutes(app, parking);

  if (webRoot !== undefined) {
    // Static hosting belongs to the standalone server; API functions never load it.
    app.register(async (staticApp) => {
      const { default: fastifyStatic } = await import('@fastify/static');
      await staticApp.register(fastifyStatic, { root: webRoot });
    });
    app.setNotFoundHandler((request, reply) => {
      const pathname = new URL(request.url, 'http://localhost').pathname;
      const isApi = pathname === '/api' || pathname.startsWith('/api/');
      if (request.method === 'GET' && !isApi && !extname(pathname)
        && request.headers.accept?.includes('text/html')) {
        return reply.sendFile(pathname==='/admin'?'admin.html':'index.html');
      }
      return reply.code(404).send({ error: 'Not Found' });
    });
  }
  return app;
}
