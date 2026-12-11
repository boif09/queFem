import express from 'express';
import { createCategoriesRouter } from './api/categories.routes.js';
import { createEmbedRouter } from './api/embed.routes.js';
import { createLocationsRouter } from './api/locations.routes.js';
import { createMediaRouter } from './api/media.routes.js';
import { createPlansRouter } from './api/plans.routes.js';
import { createSourcesRouter } from './api/sources.routes.js';
import { createSitemapRouter } from './api/sitemap.routes.js';
import { createSeoRouter } from './api/seo.routes.js';
import { ValidationError } from './api/validation.js';
import { EmbedWidgetRepository } from './db/repositories/embedWidget.repository.js';
import { PlanAliasRepository } from './db/repositories/planAlias.repository.js';
import { PlanQueryRepository } from './db/repositories/planQuery.repository.js';
import { PlanSourceImageRepository } from './db/repositories/planSourceImage.repository.js';
import { TicketmasterImageCache } from './ticketmaster/imageCache.js';
import {
  DEFAULT_MEDIA_REMOTE_FETCH_CONCURRENCY,
  DEFAULT_MEDIA_REMOTE_FETCH_QUEUE_DEPTH,
  DEFAULT_MEDIA_REMOTE_FETCH_QUEUE_WAIT_MS,
  MediaRemoteFetchLimiter,
  TicketmasterImageProxy,
  validateFeverImageUrl,
  validateGencatImageUrl,
} from './ticketmaster/imageProxy.js';
import { loadFallbackImageLibrary } from './images/fallbackImageLibrary.js';
import { EmbedUsageRecorder } from './embed/usageRecorder.js';
import { EmbedWidgetService } from './embed/widgetService.js';

export function createApp({
  db,
  defaultLanguage = 'ca',
  eventRetentionDays = 0,
  ticketmasterImagesEnabled = false,
  ticketmasterImageCachePath,
  ticketmasterImageCacheTtlHours = 6,
  ticketmasterImageCacheMaxMb = 512,
  ticketmasterImageRequestTimeoutMs = 15_000,
  ticketmasterImageMaximumBytes = 10 * 1024 * 1024,
  ticketmasterImageFetchImpl,
  feverImagesEnabled = false, feverImageCachePath, feverImageCacheTtlHours = 6,
  feverImageCacheMaxMb = 512, feverImageRequestTimeoutMs = 15_000,
  feverImageMaximumBytes = 10 * 1024 * 1024, feverImageFetchImpl,
  gencatImagesEnabled = true, gencatImageCachePath, gencatImageCacheTtlHours = 6,
  gencatImageCacheMaxMb = 512, gencatImageRequestTimeoutMs = 15_000,
  gencatImageMaximumBytes = 10 * 1024 * 1024, gencatImageFetchImpl,
  mediaRemoteFetchConcurrency = DEFAULT_MEDIA_REMOTE_FETCH_CONCURRENCY,
  mediaRemoteFetchQueueDepth = DEFAULT_MEDIA_REMOTE_FETCH_QUEUE_DEPTH,
  mediaRemoteFetchQueueWaitMs = DEFAULT_MEDIA_REMOTE_FETCH_QUEUE_WAIT_MS,
  fallbackImageLibrary,
  seoTemplatePath,
  seoTemplate,
  placeNames,
  embedUsageFlushIntervalMs = 60_000,
  now = () => new Date(),
  logger = console,
}) {
  const app = express();
  let resolvedFallbackImageLibrary = fallbackImageLibrary;
  if (resolvedFallbackImageLibrary === undefined) {
    try {
      resolvedFallbackImageLibrary = loadFallbackImageLibrary();
    } catch (error) {
      resolvedFallbackImageLibrary = null;
      logger.warn?.(`No s’ha pogut carregar la llibreria local d’imatges genèriques: ${error.message}`);
    }
  }
  const repository = new PlanQueryRepository(db, {
    eventRetentionDays, now, ticketmasterImagesEnabled, feverImagesEnabled, gencatImagesEnabled,
    fallbackImageLibrary: resolvedFallbackImageLibrary,
  });
  const imageRepository = new PlanSourceImageRepository(db, { now });
  const aliasRepository = new PlanAliasRepository(db);
  const mediaRemoteFetchLimiter = new MediaRemoteFetchLimiter(mediaRemoteFetchConcurrency, {
    maxQueueDepth: mediaRemoteFetchQueueDepth,
    maxQueueWaitMs: mediaRemoteFetchQueueWaitMs,
    logger,
  });
  const imageCache = new TicketmasterImageCache({
    directory: ticketmasterImageCachePath || `${process.cwd()}/data/cache/ticketmaster-images`,
    ttlHours: ticketmasterImageCacheTtlHours,
    maximumMb: ticketmasterImageCacheMaxMb,
    now,
  });
  const imageProxy = new TicketmasterImageProxy({
    cache: imageCache,
    fetchImpl: ticketmasterImageFetchImpl,
    timeoutMs: ticketmasterImageRequestTimeoutMs,
    maximumBytes: ticketmasterImageMaximumBytes,
    validImageIds: () => imageRepository.findAllImageIds(),
    limiter: mediaRemoteFetchLimiter,
  });
  const feverCache = new TicketmasterImageCache({ directory: feverImageCachePath || `${process.cwd()}/data/cache/fever-images`, ttlHours: feverImageCacheTtlHours, maximumMb: feverImageCacheMaxMb, now });
  const feverProxy = new TicketmasterImageProxy({ cache: feverCache, fetchImpl: feverImageFetchImpl, timeoutMs: feverImageRequestTimeoutMs, maximumBytes: feverImageMaximumBytes, validImageIds: () => imageRepository.findAllImageIds(), validateUrl: validateFeverImageUrl, limiter: mediaRemoteFetchLimiter });
  const gencatCache = new TicketmasterImageCache({
    directory: gencatImageCachePath || `${process.cwd()}/data/cache/gencat-images`,
    ttlHours: gencatImageCacheTtlHours, maximumMb: gencatImageCacheMaxMb, now,
  });
  const gencatProxy = new TicketmasterImageProxy({
    cache: gencatCache, fetchImpl: gencatImageFetchImpl, timeoutMs: gencatImageRequestTimeoutMs,
    maximumBytes: gencatImageMaximumBytes, validImageIds: () => imageRepository.findAllImageIds(),
    validateUrl: validateGencatImageUrl, limiter: mediaRemoteFetchLimiter,
  });

  app.disable('x-powered-by');
  app.use(createSeoRouter(repository, { templatePath: seoTemplatePath, template: seoTemplate, aliasRepository, now }));
  app.use('/api/sitemap.xml', createSitemapRouter(repository, { now }));
  app.use('/api/media', createMediaRouter({
    repository: imageRepository, proxy: imageProxy, enabled: ticketmasterImagesEnabled,
    feverProxy, feverEnabled: feverImagesEnabled, gencatProxy, gencatEnabled: gencatImagesEnabled,
  }));
  app.use('/api/plans', createPlansRouter(repository, defaultLanguage, { aliasRepository }));
  app.use('/api/categories', createCategoriesRouter(repository));
  app.use('/api/sources', createSourcesRouter(repository));
  app.use('/api', createLocationsRouter(repository));

  const embedWidgetRepository = new EmbedWidgetRepository(db, { now });
  const embedUsageRecorder = new EmbedUsageRecorder({
    repository: embedWidgetRepository, now, flushIntervalMs: embedUsageFlushIntervalMs, logger,
  });
  app.locals.embedUsageRecorder = embedUsageRecorder;
  app.use('/embed', createEmbedRouter({
    widgetRepository: embedWidgetRepository,
    widgetService: new EmbedWidgetService({ planRepository: repository, ...(placeNames && { placeNames }), now }),
    usageRecorder: embedUsageRecorder,
    logger,
  }));

  app.use((request, response) => {
    response.status(404).json({
      error: { code: 'NOT_FOUND', message: 'Endpoint no trobat.' },
    });
  });

  app.use((error, request, response, next) => {
    if (response.headersSent) return next(error);
    if (error instanceof ValidationError) {
      return response.status(400).json({
        error: { code: error.code, message: error.message },
      });
    }
    logger.error('Error intern de l’API.');
    return response.status(500).json({
      error: { code: 'INTERNAL_ERROR', message: 'S’ha produït un error intern.' },
    });
  });

  return app;
}
