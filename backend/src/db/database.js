import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';
import { isOutsideCatalonia } from '../location/cataloniaScope.js';
import { distanceKm } from '../location/distance.js';
import { isTemporallyInvalid } from '../quality/temporalCoherence.js';
import { normalizeForFingerprint } from '../normalizers/text.normalizer.js';
import { isChristmasPlan } from '../themes/christmas.js';

export function openDatabase(databasePath, { readonly = false, configureJournal = true, fileMustExist = false } = {}) {
  if (!readonly && !fileMustExist) fs.mkdirSync(path.dirname(databasePath), { recursive: true });

  const db = new Database(databasePath, readonly ? { readonly: true, fileMustExist: true } : fileMustExist ? { fileMustExist: true } : undefined);
  db.function('is_outside_catalonia', { deterministic: true }, (province, comarca, municipality, locality) => (
    isOutsideCatalonia({
      province,
      comarca,
      municipality,
      locality,
    }) ? 1 : 0
  ));
  db.function('normalize_location', { deterministic: true }, (value) => normalizeForFingerprint(value));
  db.function('distance_km', { deterministic: true }, distanceKm);
  db.function(
    'is_christmas_plan',
    { deterministic: true },
    (titleCa, titleEs, originalTitle, subtitleCa, subtitleEs, descriptionCa, descriptionEs, originalDescription) => (
      isChristmasPlan({
        titleCa, titleEs, originalTitle, subtitleCa, subtitleEs, descriptionCa, descriptionEs, originalDescription,
      }) ? 1 : 0
    ),
  );
  db.function(
    'is_temporally_invalid',
    { deterministic: true },
    (kind, permanent, startDate, endDate, currentYear) => (
      isTemporallyInvalid({
        kind,
        permanent,
        start_date: startDate,
        end_date: endDate,
      }, { currentYear }) ? 1 : 0
    ),
  );
  db.pragma('foreign_keys = ON');
  if (!readonly && configureJournal) db.pragma('journal_mode = WAL');
  db.pragma('busy_timeout = 5000');
  return db;
}
