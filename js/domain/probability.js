import { BALLS_PER_LETTER, LETTERS, countByLetter } from './balls.js';
import { CARD_SIZE, winPatternsFor } from './card.js';

/**
 * Chance estimada de existir ao menos uma cartela vencedora, dadas as bolas já sorteadas.
 *
 * Modelo: cada cartela é gerada ao acaso, como no bingo tradicional. A coluna B recebe
 * números distintos de 1 a 15 em ordem aleatória, a I de 16 a 30 e assim por diante;
 * a coluna N tem 4 números e o espaço livre no centro. As cartelas são independentes.
 * É uma estimativa sobre cartelas aleatórias, não a confirmação de um ganhador real.
 *
 * O cálculo é exato para esse modelo, sem simulação. Numa coluna em que já saíram k das
 * 15 bolas, a chance de m células específicas estarem todas sorteadas é
 * k/15 · (k−1)/14 · … (m fatores). Como cada coluna usa uma faixa própria de números,
 * as chances das colunas se multiplicam. A chance de completar ao menos um padrão da
 * regra vem da inclusão–exclusão sobre os padrões: no máximo 12 linhas, ou seja,
 * 4.095 combinações, um cálculo instantâneo.
 */

const COLUMN_MASKS = Array.from({ length: CARD_SIZE }, (_, column) =>
  cellsToMask(Array.from({ length: CARD_SIZE }, (_, row) => row * CARD_SIZE + column)),
);

/**
 * @param {{ draws: number[], winRule: string, cardCount: number }} game
 * @returns {number} probabilidade entre 0 e 1
 */
export function estimateWinProbability({ draws, winRule, cardCount }) {
  if (!Number.isInteger(cardCount) || cardCount < 1) {
    throw new RangeError(`Quantidade de cartelas inválida: ${cardCount}.`);
  }
  const singleCard = cardWinProbability(draws, winRule);
  if (singleCard >= 1) return 1;
  // 1 − (1 − p)^n com log1p/expm1, para não perder precisão quando p é muito pequeno.
  return -Math.expm1(cardCount * Math.log1p(-singleCard));
}

/**
 * Chance de uma única cartela aleatória cumprir a regra com as bolas sorteadas.
 * @param {number[]} draws
 * @param {string} winRule
 * @returns {number} probabilidade entre 0 e 1
 */
export function cardWinProbability(draws, winRule) {
  const patternMasks = winPatternsFor(winRule).map(cellsToMask);
  const coverage = coverageByColumn(draws);
  // unionMasks[s] = células de todos os padrões do subconjunto s (bits de s = padrões).
  const unionMasks = new Int32Array(2 ** patternMasks.length);
  let probability = 0;

  for (let subset = 1; subset < unionMasks.length; subset += 1) {
    const lowestBit = subset & -subset;
    unionMasks[subset] = unionMasks[subset ^ lowestBit] | patternMasks[31 - Math.clz32(lowestBit)];
    const allDrawn = probabilityAllCellsDrawn(unionMasks[subset], coverage);
    probability += countBits(subset) % 2 === 1 ? allDrawn : -allDrawn;
  }
  // A soma alternada pode sair de [0, 1] por erro de arredondamento na última casa.
  return Math.min(1, Math.max(0, probability));
}

/** coverage[coluna][m] = chance de m células específicas da coluna estarem sorteadas. */
function coverageByColumn(draws) {
  const drawnByLetter = countByLetter(draws);
  return LETTERS.map((letter) => {
    const drawn = drawnByLetter[letter];
    const chances = [1];
    for (let cells = 1; cells <= CARD_SIZE; cells += 1) {
      const nextCellChance = Math.max(0, drawn - cells + 1) / (BALLS_PER_LETTER - cells + 1);
      chances.push(chances[cells - 1] * nextCellChance);
    }
    return chances;
  });
}

function probabilityAllCellsDrawn(cellsMask, coverage) {
  let probability = 1;
  for (let column = 0; column < CARD_SIZE && probability > 0; column += 1) {
    probability *= coverage[column][countBits(cellsMask & COLUMN_MASKS[column])];
  }
  return probability;
}

function cellsToMask(cells) {
  return cells.reduce((mask, cell) => mask | (1 << cell), 0);
}

function countBits(value) {
  let count = 0;
  for (let remaining = value; remaining !== 0; remaining &= remaining - 1) count += 1;
  return count;
}
