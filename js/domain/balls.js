/**
 * Numeração do bingo tradicional de 75 bolas, dividido nas colunas B-I-N-G-O:
 * B 1–15, I 16–30, N 31–45, G 46–60 e O 61–75.
 */

export const TOTAL_BALLS = 75;
export const BALLS_PER_LETTER = 15;
export const LETTERS = Object.freeze(['B', 'I', 'N', 'G', 'O']);
export const ALL_BALL_NUMBERS = Object.freeze(
  Array.from({ length: TOTAL_BALLS }, (_, index) => index + 1),
);

/**
 * @param {unknown} value
 * @returns {boolean} se o valor é o número de uma bola existente
 */
export function isBallNumber(value) {
  return Number.isInteger(value) && value >= 1 && value <= TOTAL_BALLS;
}

/**
 * @param {number} number
 * @returns {string} a letra da coluna a que a bola pertence
 */
export function letterForNumber(number) {
  if (!isBallNumber(number)) {
    throw new RangeError(`Bola inválida: ${number}. Use números inteiros de 1 a ${TOTAL_BALLS}.`);
  }
  return LETTERS[Math.floor((number - 1) / BALLS_PER_LETTER)];
}

/**
 * Identificação da bola como é cantada no sorteio, por exemplo "G 52".
 * O espaço não separável impede que letra e número fiquem em linhas diferentes.
 * @param {number} number
 */
export function ballLabel(number) {
  return `${letterForNumber(number)}\u00a0${number}`;
}

/**
 * @param {string} letter
 * @returns {number[]} os 15 números da coluna, em ordem crescente
 */
export function numbersForLetter(letter) {
  const columnIndex = LETTERS.indexOf(letter);
  if (columnIndex === -1) {
    throw new RangeError(`Letra inválida: ${letter}.`);
  }
  const firstNumber = columnIndex * BALLS_PER_LETTER + 1;
  return Array.from({ length: BALLS_PER_LETTER }, (_, offset) => firstNumber + offset);
}

/**
 * @param {Iterable<number>} numbers
 * @returns {Record<string, number>} quantas bolas há de cada letra, incluindo as zeradas
 */
export function countByLetter(numbers) {
  const counts = Object.fromEntries(LETTERS.map((letter) => [letter, 0]));
  for (const number of numbers) {
    counts[letterForNumber(number)] += 1;
  }
  return counts;
}
