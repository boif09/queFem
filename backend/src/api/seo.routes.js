import fs from 'node:fs';
import path from 'node:path';
import { Router } from 'express';
import { buildEventJsonLd, compactDescription, PUBLIC_ORIGIN } from '../../../shared/seo/eventJsonLd.js';
import { renderSeoHtml } from '../seo/seoHtml.js';
import { validatePlanId } from './validation.js';
import { christmasSeasonAt } from '../../../shared/seasons/christmasSeason.js';

const HOME = { title: 'Tens pla? | Plans i activitats a Catalunya', description: 'Descobreix concerts, festes, cultura, mercats i activitats arreu de Catalunya. Troba què fer avui o aquest cap de setmana amb Tens pla?.' };
const PLANS = { title: 'Explora plans a Catalunya | Tens pla?', description: 'Explora concerts, festes, cultura, mercats i activitats disponibles arreu de Catalunya amb Tens pla?.' };
const TODAY = { title: 'Què fer avui a Catalunya | Tens pla?', description: 'Descobreix activitats, festes, cultura, concerts i plans per fer avui arreu de Catalunya amb Tens pla?.' };
const WEEKEND = { title: 'Què fer aquest cap de setmana a Catalunya | Tens pla?', description: 'Descobreix activitats i plans per fer aquest cap de setmana arreu de Catalunya amb Tens pla?.' };
const CHRISTMAS = { title: 'Plans de Nadal a Catalunya | Tens pla?', description: 'Pessebres vivents, fires de Nadal, concerts, tions i cavalcades de Reis: descobreix els plans de Nadal arreu de Catalunya amb Tens pla?.' };
const CHRISTMAS_BODY = '<main><h1>Plans de Nadal a Catalunya</h1><p>Pessebres vivents, fires de Nadal, concerts, tions i cavalcades de Reis arreu de Catalunya, del 1 de desembre al 6 de gener.</p><nav aria-label="Més plans"><a href="/cap-de-setmana">Consulta plans per a aquest cap de setmana</a><a href="/plans">Explora tots els plans a Catalunya</a></nav></main>';
const HOME_BODY = '<nav aria-label="Descobriu plans"><a href="/avui">Descobreix què fer avui a Catalunya</a><a href="/cap-de-setmana">Troba plans per a aquest cap de setmana</a><a href="/plans">Explora tots els plans a Catalunya</a></nav>';
const TODAY_BODY = '<main><h1>Què fer avui a Catalunya</h1><p>Descobreix activitats, festes, cultura, concerts i altres plans per fer avui arreu de Catalunya.</p><p>Els plans s\'actualitzen automàticament a partir de les fonts disponibles.</p><nav aria-label="Més plans"><a href="/cap-de-setmana">Consulta plans per a aquest cap de setmana</a><a href="/plans">Explora tots els plans a Catalunya</a></nav></main>';
const WEEKEND_BODY = '<main><h1>Què fer aquest cap de setmana a Catalunya</h1><p>Descobreix plans i activitats per gaudir aquest cap de setmana arreu de Catalunya.</p><p>Els plans s\'actualitzen automàticament a partir de les fonts disponibles.</p><nav aria-label="Més plans"><a href="/avui">Descobreix què fer avui a Catalunya</a><a href="/plans">Explora tots els plans a Catalunya</a></nav></main>';

function sendHtml(response, status, html) { return response.status(status).type('html').send(html); }
function notFoundHtml(template) { return renderSeoHtml(template, { title: 'Pàgina no trobada | Tens pla?', description: 'La pàgina sol·licitada no existeix o ja no està disponible.', robots: 'noindex,follow' }); }
function planMetadata(plan) {
  const locationLabel = plan.municipality ? ` a ${plan.municipality}` : '';
  const title = `${plan.title}${locationLabel} | Tens pla?`;
  const description = compactDescription(plan.description) || `Consulta data, ubicació i informació de ${plan.title}${locationLabel}.`;
  const canonicalPath = `/plans/${encodeURIComponent(plan.id)}`;
  return { title, description, canonicalPath, jsonLd: buildEventJsonLd(plan, `${PUBLIC_ORIGIN}${canonicalPath}`, description) };
}

export function createSeoRouter(repository, { templatePath = path.resolve(process.cwd(), 'frontend/dist/index.html'), template = null, aliasRepository = null, now = () => new Date() } = {}) {
  const router = Router();
  const readTemplate = () => template ?? fs.readFileSync(templatePath, 'utf8');
  const withTemplate = (handler) => (request, response, next) => {
    try { return handler(request, response, readTemplate()); } catch (error) { return next(error); }
  };
  router.get('/', withTemplate((request, response, html) => {
    const filtered = Object.keys(request.query).length > 0;
    return sendHtml(response, 200, renderSeoHtml(html, { ...HOME, robots: filtered ? 'noindex,follow' : 'index,follow', canonicalPath: filtered ? null : '/', bodyHtml: HOME_BODY }));
  }));
  router.get('/plans', withTemplate((request, response, html) => {
    const filtered = Object.keys(request.query).length > 0;
    return sendHtml(response, 200, renderSeoHtml(html, { ...PLANS, robots: filtered ? 'noindex,follow' : 'index,follow', canonicalPath: filtered ? null : '/plans' }));
  }));
  router.get('/avui', withTemplate((request, response, html) => {
    const filtered = Object.keys(request.query).length > 0;
    return sendHtml(response, 200, renderSeoHtml(html, { ...TODAY, robots: filtered ? 'noindex,follow' : 'index,follow', canonicalPath: filtered ? null : '/avui', bodyHtml: TODAY_BODY }));
  }));
  router.get('/cap-de-setmana', withTemplate((request, response, html) => {
    const filtered = Object.keys(request.query).length > 0;
    return sendHtml(response, 200, renderSeoHtml(html, { ...WEEKEND, robots: filtered ? 'noindex,follow' : 'index,follow', canonicalPath: filtered ? null : '/cap-de-setmana', bodyHtml: WEEKEND_BODY }));
  }));
  // Seasonal page: outside 1 December - 6 January it redirects (302, temporary) to the full listing.
  router.get(['/plans-de-nadal', '/planes-de-navidad'], withTemplate((request, response, html) => {
    if (!christmasSeasonAt(now()).active) return response.redirect(302, '/plans');
    const filtered = Object.keys(request.query).length > 0;
    return sendHtml(response, 200, renderSeoHtml(html, { ...CHRISTMAS, robots: filtered ? 'noindex,follow' : 'index,follow', canonicalPath: filtered ? null : '/plans-de-nadal', bodyHtml: CHRISTMAS_BODY }));
  }));
  router.get('/plans/:id', withTemplate((request, response, html) => {
    let id;
    try { id = validatePlanId(request.params.id); } catch { return sendHtml(response, 404, notFoundHtml(html)); }
    const canonicalId = aliasRepository?.findCanonicalId(id);
    if (canonicalId !== null && canonicalId !== undefined) {
      const query = new URLSearchParams(request.query).toString();
      return response.redirect(301, `/plans/${canonicalId}${query ? `?${query}` : ''}`);
    }
    const plan = repository.findById(id, 'ca');
    if (!plan) return sendHtml(response, 404, notFoundHtml(html));
    const event = plan.kind === 'event';
    const metadata = planMetadata(plan);
    return sendHtml(response, 200, renderSeoHtml(html, {
      ...metadata,
      robots: event ? 'index,follow' : 'noindex,follow',
      canonicalPath: event ? metadata.canonicalPath : null,
      jsonLd: event ? metadata.jsonLd : null,
    }));
  }));
  return router;
}
