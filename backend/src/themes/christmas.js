// Seasonal "Plans de Nadal" theme. There is no Christmas category in the data, so a plan counts as
// Christmas-related when its title, subtitle or the start of its description names a Christmas term.
// Terms are matched as whole words (so "tió" never matches "bestiola") and the description is only read
// from its start, because opening-hours notes such as "tancat per Nadal" sit at the end of long texts.

const WORD_BEFORE = '(?<![\\p{L}\\p{N}])';
const WORD_AFTER = '(?![\\p{L}\\p{N}])';

// Accent-tolerant on purpose: titles are often written without accents ("Caga tio").
const TERMS = [
  'nadal(?:s|es|enc|enca|encs|enques)?',
  'navidad(?:es)?',
  'navide[nñ][oa]s?',
  'pessebres?',
  'pesebres?',
  'caga ?ti[oó]',
  'ti[oó] de nadal',
  'santa l{1,2}[uú]c[ií]a',
  'pastorets',
  'pastorcillos',
  'villancics?',
  'villancicos?',
  'pare noel',
  'papa noel',
  'reis mags',
  'reyes magos',
  'cavalcada (?:de(?:ls)? )?reis',
  'cavalcada (?:de )?reyes',
  'cavalcada reial',
  'nit de reis',
  'noche de reyes',
  'dia de reis',
  'carter reial',
];
// The accented "tió" alone is the Catalan Yule log; the unaccented "tio" is "uncle" in Spanish.
const ACCENTED_ONLY_TERMS = ['tió'];

const CHRISTMAS_PATTERN = new RegExp(
  `${WORD_BEFORE}(?:${[...TERMS, ...ACCENTED_ONLY_TERMS].join('|')})${WORD_AFTER}`,
  'iu',
);
// The tennis player's surname is not a Christmas term.
const NOT_CHRISTMAS = /\b(?:rafa|rafael|rafel)\s+nadal\b/giu;

export const DESCRIPTION_CHARACTERS = 300;

export function matchesChristmasText(value) {
  if (typeof value !== 'string' || value === '') return false;
  return CHRISTMAS_PATTERN.test(value.normalize('NFC').replace(NOT_CHRISTMAS, ' '));
}

export function isChristmasPlan({
  titleCa, titleEs, originalTitle, subtitleCa, subtitleEs, descriptionCa, descriptionEs, originalDescription,
}) {
  const heads = [titleCa, titleEs, originalTitle, subtitleCa, subtitleEs];
  const descriptions = [descriptionCa, descriptionEs, originalDescription]
    .map((value) => (typeof value === 'string' ? value.slice(0, DESCRIPTION_CHARACTERS) : value));
  return [...heads, ...descriptions].some(matchesChristmasText);
}
