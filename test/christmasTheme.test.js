import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import request from 'supertest';
import { createApp } from '../backend/src/app.js';
import { isChristmasPlan, matchesChristmasText } from '../backend/src/themes/christmas.js';
import { christmasSeason, christmasSeasonAt } from '../shared/seasons/christmasSeason.js';
import { validatePlansQuery, ValidationError } from '../backend/src/api/validation.js';
import { withTestDatabase } from './helpers.js';

const template = fs.readFileSync(new URL('../frontend/index.html', import.meta.url), 'utf8');

test('Christmas terms match as whole words, with or without accents', () => {
  for (const text of [
    'Fira de Nadal de Vic', 'Mercat nadalenc', 'Nadales a la plaça', 'Pessebre vivent d’Olesa', 'Pesebre viviente',
    'Caga tió al Parc', 'Cagatió', 'Caga tio', 'El Tió de Nadal', 'Fira de Santa Llúcia', 'Fira de Santa Lucia',
    'Els Pastorets', 'Cavalcada de Reis', 'Cavalcada dels Reis', 'Nit de Reis', 'Reis Mags a Girona', 'Concert de villancics',
    'Concierto de villancicos', 'Mercadillo navideño', 'Navidad en Sitges', 'Visita del Pare Noel',
  ]) {
    assert.equal(matchesChristmasText(text), true, text);
  }
});

test('Christmas terms do not match inside other words or in unrelated meanings', () => {
  for (const text of [
    'Tour per la bestiola', 'Antiochia', 'Tío Canalla', 'Mi tio favorito', 'Partit de Rafa Nadal', 'Rafael Nadal Academy',
    'Lluís Reis i Ferrer', 'Els Reis Catòlics', 'Llúcia Ramis', 'Pastoretes de Sitges', '', null, undefined,
  ]) {
    assert.equal(matchesChristmasText(text), false, String(text));
  }
});

test('a plan is Christmas-related by title, subtitle or the start of its description only', () => {
  assert.equal(isChristmasPlan({ titleCa: 'Concert de Nadal' }), true);
  assert.equal(isChristmasPlan({ titleEs: 'Mercado de Navidad' }), true);
  assert.equal(isChristmasPlan({ originalTitle: 'Pessebre vivent' }), true);
  assert.equal(isChristmasPlan({ subtitleCa: 'Especial Nadal' }), true);
  assert.equal(isChristmasPlan({ titleCa: 'Museu', descriptionCa: 'Exposició de pessebres del món.' }), true);
  assert.equal(isChristmasPlan({
    titleCa: 'Museu de la Ciència', descriptionCa: `${'Visita guiada. '.repeat(40)} Tancat per Nadal.`,
  }), false);
  assert.equal(isChristmasPlan({ titleCa: 'Concert de jazz', descriptionCa: 'Una nit de jazz.' }), false);
});

test('the Christmas season runs from 1 December to 6 January in Catalonia', () => {
  assert.deepEqual(christmasSeason('2026-12-01'), { active: true, dateFrom: '2026-12-01', dateTo: '2027-01-06' });
  assert.deepEqual(christmasSeason('2026-12-31'), { active: true, dateFrom: '2026-12-31', dateTo: '2027-01-06' });
  assert.deepEqual(christmasSeason('2027-01-01'), { active: true, dateFrom: '2027-01-01', dateTo: '2027-01-06' });
  assert.deepEqual(christmasSeason('2027-01-06'), { active: true, dateFrom: '2027-01-06', dateTo: '2027-01-06' });
  for (const day of ['2026-11-30', '2027-01-07', '2027-06-15', 'nope', '']) {
    assert.deepEqual(christmasSeason(day), { active: false }, day);
  }
  // 23:30 UTC on 30 November is already 1 December in Catalonia.
  assert.equal(christmasSeasonAt(new Date('2026-11-30T23:30:00.000Z')).active, true);
  assert.equal(christmasSeasonAt(new Date('2027-01-06T23:30:00.000Z')).active, false);
});

test('the plans query accepts only the known theme', () => {
  assert.equal(validatePlansQuery({ theme: 'nadal' }).theme, 'nadal');
  assert.equal(validatePlansQuery({}).theme, undefined);
  assert.throws(() => validatePlansQuery({ theme: 'estiu' }), ValidationError);
  assert.throws(() => validatePlansQuery({ theme: ['nadal', 'nadal'] }), ValidationError);
});

function insertPlan(db, { title, description = null, startDate = '2026-12-20', municipality = 'Vic', isFree = null }) {
  const now = '2026-12-10T10:00:00.000Z';
  const planId = Number(db.prepare(`INSERT INTO plans (
    kind, fingerprint, original_language, original_title, title_ca, description_ca, start_date, end_date, permanent,
    province, municipality, is_free, quality_score, status, created_at, updated_at
  ) VALUES ('event', ?, 'ca', ?, ?, ?, ?, ?, 0, 'Barcelona', ?, ?, 80, 'active', ?, ?)`).run(
    `theme-${title}`, title, title, description, startDate, startDate, municipality, isFree, now, now,
  ).lastInsertRowid);
  db.prepare(`INSERT INTO plan_sources (plan_id,source_id,source_record_id,source_payload_json,imported_at,last_seen_at)
    SELECT ?,id,?,'{}',?,? FROM sources WHERE key='gencat-agenda'`).run(planId, `theme-${planId}`, now, now);
  return planId;
}

function appAt(db, iso) {
  return createApp({
    db, seoTemplate: template, fallbackImageLibrary: null, now: () => new Date(iso), logger: { error() {} },
  });
}

test('theme=nadal returns only Christmas plans and combines with the usual filters', async () => {
  await withTestDatabase(async (db) => {
    const fair = insertPlan(db, { title: 'Fira de Nadal', municipality: 'Vic', isFree: 1 });
    const paid = insertPlan(db, { title: 'Concert de Nadal', municipality: 'Girona', isFree: 0 });
    const lateJanuary = insertPlan(db, { title: 'Pessebre vivent', startDate: '2027-02-10', municipality: 'Manresa' });
    insertPlan(db, { title: 'Concert de jazz' });
    insertPlan(db, { title: 'Bestiola al parc' });
    const app = appAt(db, '2026-12-11T12:00:00.000Z');
    const ids = async (query) => (await request(app).get('/api/plans').query(query)).body.data.map((plan) => plan.id).sort((a, b) => a - b);

    assert.deepEqual(await ids({ theme: 'nadal' }), [fair, paid, lateJanuary]);
    assert.deepEqual(await ids({ theme: 'nadal', dateFrom: '2026-12-11', dateTo: '2027-01-06' }), [fair, paid]);
    assert.deepEqual(await ids({ theme: 'nadal', municipality: 'Vic' }), [fair]);
    assert.deepEqual(await ids({ theme: 'nadal', free: 'true' }), [fair]);
    assert.equal((await request(app).get('/api/plans').query({ theme: 'estiu' })).status, 400);
  });
});

test('the Christmas page redirects out of season and is indexable and in the sitemap in season', async () => {
  await withTestDatabase(async (db) => {
    const winter = appAt(db, '2026-12-11T12:00:00.000Z');
    for (const path of ['/plans-de-nadal', '/planes-de-navidad']) {
      const page = await request(winter).get(path);
      assert.equal(page.status, 200, path);
      assert.match(page.text, /<title>Plans de Nadal a Catalunya \| Tens pla\?<\/title>/);
      assert.match(page.text, /name="robots" content="index,follow"/);
      assert.match(page.text, /<link rel="canonical" href="https:\/\/tenspla\.cat\/plans-de-nadal"/);
    }
    const filtered = await request(winter).get('/plans-de-nadal?municipality=Vic');
    assert.match(filtered.text, /name="robots" content="noindex,follow"/);
    assert.match((await request(winter).get('/api/sitemap.xml')).text, /<loc>https:\/\/tenspla\.cat\/plans-de-nadal<\/loc>/);

    const spring = appAt(db, '2027-03-15T12:00:00.000Z');
    const closed = await request(spring).get('/plans-de-nadal');
    assert.equal(closed.status, 302);
    assert.equal(closed.headers.location, '/plans');
    assert.doesNotMatch((await request(spring).get('/api/sitemap.xml')).text, /plans-de-nadal/);
  });
});
