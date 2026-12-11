// Season of the "Plans de Nadal" section: 1 December to 6 January (Reis), calendar days in Catalonia.
// Pure function of a Catalonia calendar date (YYYY-MM-DD), shared by the API, the SEO pages and the app.
export const CHRISTMAS_THEME = 'nadal';

export function christmasSeason(todayIso) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(todayIso || '');
  if (!match) return { active: false };
  const [, yearText, month, day] = match;
  const year = Number(yearText);
  if (month === '12') return { active: true, dateFrom: todayIso, dateTo: `${year + 1}-01-06` };
  if (month === '01' && Number(day) <= 6) return { active: true, dateFrom: todayIso, dateTo: `${year}-01-06` };
  return { active: false };
}

export function cataloniaDateIso(now = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Madrid', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(now);
  const value = Object.fromEntries(parts.map(({ type, value: part }) => [type, part]));
  return `${value.year}-${value.month}-${value.day}`;
}

export function christmasSeasonAt(now = new Date()) {
  return christmasSeason(cataloniaDateIso(now));
}
