/** Formatação de números, datas e durações no padrão brasileiro. */

const LOCALE = 'pt-BR';
const percentFormat = new Intl.NumberFormat(LOCALE, { style: 'percent', maximumFractionDigits: 1 });
const integerFormat = new Intl.NumberFormat(LOCALE);
const dateFormat = new Intl.DateTimeFormat(LOCALE, { dateStyle: 'short' });
const timeFormat = new Intl.DateTimeFormat(LOCALE, { timeStyle: 'short' });
const listFormat = new Intl.ListFormat(LOCALE, { type: 'conjunction' });

/** @param {number} ratio valor entre 0 e 1 */
export function formatPercent(ratio) {
  return percentFormat.format(ratio);
}

/**
 * Como formatPercent, mas sem arredondar para 0% ou 100% o que não é impossível
 * nem garantido: 0,04% vira "< 0,1%" e 99,96% vira "> 99,9%".
 * @param {number} probability valor entre 0 e 1
 */
export function formatProbability(probability) {
  const smallest = 0.001;
  if (probability <= 0) return percentFormat.format(0);
  if (probability >= 1) return percentFormat.format(1);
  if (probability < smallest) return `< ${percentFormat.format(smallest)}`;
  if (probability > 1 - smallest) return `> ${percentFormat.format(1 - smallest)}`;
  return percentFormat.format(probability);
}

/** @param {number} value */
export function formatInteger(value) {
  return integerFormat.format(value);
}

/**
 * @param {number} milliseconds
 * @returns {string} no formato 00:12:34
 */
export function formatDuration(milliseconds) {
  const totalSeconds = Math.floor(milliseconds / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return [hours, minutes, seconds].map((part) => String(part).padStart(2, '0')).join(':');
}

/**
 * @param {string} isoDate
 * @returns {string} por exemplo "24/12/2026 às 21:35"
 */
export function formatDateTime(isoDate) {
  const date = new Date(isoDate);
  return `${dateFormat.format(date)} às ${timeFormat.format(date)}`;
}

/**
 * @param {string[]} names
 * @returns {string} por exemplo "Ana, Bia e Caio"
 */
export function formatNameList(names) {
  return listFormat.format(names);
}
