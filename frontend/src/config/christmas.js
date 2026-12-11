// "Plans de Nadal" is a seasonal section (1 December - 6 January). The season itself is decided by
// shared/seasons/christmasSeason.js, the same rule the API uses for the sitemap and the SEO page.
export const CHRISTMAS_PATHS = ['/plans-de-nadal', '/planes-de-navidad'];

export function christmasPath(language) {
  return language === 'es' ? '/planes-de-navidad' : '/plans-de-nadal';
}
