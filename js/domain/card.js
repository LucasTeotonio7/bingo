/**
 * Cartela tradicional 5x5 do bingo de 75 bolas e os padrões de cada regra de vitória.
 *
 * As células são indexadas linha a linha (índice = linha * 5 + coluna) e a coluna
 * indica a letra (0 = B … 4 = O). O centro é o espaço livre: conta como marcado desde
 * o início, por isso não aparece em nenhum padrão.
 */

export const CARD_SIZE = 5;
export const FREE_CELL = 12;

export const WinRule = Object.freeze({
  HORIZONTAL_LINE: 'horizontal-line',
  VERTICAL_LINE: 'vertical-line',
  DIAGONAL_LINE: 'diagonal-line',
  ANY_LINE: 'any-line',
  FULL_CARD: 'full-card',
});

const positions = Array.from({ length: CARD_SIZE }, (_, index) => index);
const cellAt = (row, column) => row * CARD_SIZE + column;
const withoutFreeCell = (cells) => Object.freeze(cells.filter((cell) => cell !== FREE_CELL));

const ROWS = positions.map((row) => withoutFreeCell(positions.map((column) => cellAt(row, column))));
const COLUMNS = positions.map((column) => withoutFreeCell(positions.map((row) => cellAt(row, column))));
const DIAGONALS = [
  withoutFreeCell(positions.map((index) => cellAt(index, index))),
  withoutFreeCell(positions.map((index) => cellAt(index, CARD_SIZE - 1 - index))),
];
const ALL_CELLS = withoutFreeCell(Array.from({ length: CARD_SIZE * CARD_SIZE }, (_, cell) => cell));

const PATTERNS_BY_RULE = Object.freeze({
  [WinRule.HORIZONTAL_LINE]: Object.freeze(ROWS),
  [WinRule.VERTICAL_LINE]: Object.freeze(COLUMNS),
  [WinRule.DIAGONAL_LINE]: Object.freeze(DIAGONALS),
  [WinRule.ANY_LINE]: Object.freeze([...ROWS, ...COLUMNS, ...DIAGONALS]),
  [WinRule.FULL_CARD]: Object.freeze([ALL_CELLS]),
});

/** @param {unknown} value */
export function isWinRule(value) {
  return typeof value === 'string' && Object.hasOwn(PATTERNS_BY_RULE, value);
}

/**
 * Conjuntos de células que, completos, cumprem a regra (basta completar um deles).
 * @param {string} winRule um dos valores de WinRule
 * @returns {ReadonlyArray<ReadonlyArray<number>>}
 */
export function winPatternsFor(winRule) {
  if (!isWinRule(winRule)) {
    throw new RangeError(`Regra de vitória desconhecida: ${winRule}.`);
  }
  return PATTERNS_BY_RULE[winRule];
}

/**
 * Menor quantidade de bolas com que a regra pode ser cumprida: 4 numa linha que passa
 * pelo espaço livre e 24 na cartela cheia.
 * @param {string} winRule
 */
export function minimumBallsToWin(winRule) {
  return Math.min(...winPatternsFor(winRule).map((pattern) => pattern.length));
}
