import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { ALL_BALL_NUMBERS, LETTERS, countByLetter, numbersForLetter } from '../js/domain/balls.js';
import { WinRule } from '../js/domain/card.js';
import { cardWinProbability, estimateWinProbability } from '../js/domain/probability.js';
import { createSeededRandom, shuffle } from './helpers/random.js';

const ALL_RULES = Object.values(WinRule);
const EVERYTHING_BUT_N = ALL_BALL_NUMBERS.filter((number) => number < 31 || number > 45);

const choose = (n, k) => {
  if (k < 0 || k > n) return 0;
  let result = 1;
  for (let index = 1; index <= k; index += 1) result = (result * (n - k + index)) / index;
  return result;
};

/** Chance de uma coluna de m números (de 15) estar inteira entre as k bolas sorteadas da letra. */
const columnComplete = (drawnInLetter, cellsInColumn) => choose(drawnInLetter, cellsInColumn) / choose(15, cellsInColumn);

describe('casos determinísticos', () => {
  test('sem bolas sorteadas ninguém pode ter bingo', () => {
    for (const rule of ALL_RULES) assert.equal(cardWinProbability([], rule), 0, rule);
  });

  test('com as 75 bolas toda cartela cumpre qualquer regra', () => {
    for (const rule of ALL_RULES) assert.equal(cardWinProbability(ALL_BALL_NUMBERS, rule), 1, rule);
  });

  test('abaixo do mínimo de bolas a chance é zero', () => {
    assert.equal(cardWinProbability([1, 16, 46], WinRule.ANY_LINE), 0);
    assert.equal(cardWinProbability(ALL_BALL_NUMBERS.slice(0, 23), WinRule.FULL_CARD), 0);
  });

  test('o espaço livre completa a linha do meio e as diagonais sem bolas da coluna N', () => {
    assert.equal(cardWinProbability(EVERYTHING_BUT_N, WinRule.HORIZONTAL_LINE), 1);
    assert.equal(cardWinProbability(EVERYTHING_BUT_N, WinRule.DIAGONAL_LINE), 1);
    assert.equal(cardWinProbability(EVERYTHING_BUT_N, WinRule.VERTICAL_LINE), 1);
    assert.equal(cardWinProbability(EVERYTHING_BUT_N, WinRule.FULL_CARD), 0);
  });
});

describe('fórmulas fechadas', () => {
  const random = createSeededRandom(2026);
  const drawSets = [10, 18, 27, 40, 55].map((size) => shuffle(ALL_BALL_NUMBERS, random).slice(0, size));

  test('linha vertical: colunas independentes', () => {
    for (const draws of drawSets) {
      const counts = countByLetter(draws);
      const noColumn = LETTERS.reduce(
        (product, letter) => product * (1 - columnComplete(counts[letter], letter === 'N' ? 4 : 5)),
        1,
      );
      assertClose(cardWinProbability(draws, WinRule.VERTICAL_LINE), 1 - noColumn);
    }
  });

  test('cartela cheia: todas as colunas completas', () => {
    for (const draws of drawSets) {
      const counts = countByLetter(draws);
      const expected = LETTERS.reduce(
        (product, letter) => product * columnComplete(counts[letter], letter === 'N' ? 4 : 5),
        1,
      );
      assertClose(cardWinProbability(draws, WinRule.FULL_CARD), expected);
    }
  });

  test('diagonais: as duas compartilham só o espaço livre', () => {
    for (const draws of drawSets) {
      const counts = countByLetter(draws);
      const outerLetters = ['B', 'I', 'G', 'O'];
      const one = outerLetters.reduce((product, letter) => product * (counts[letter] / 15), 1);
      const both = outerLetters.reduce(
        (product, letter) => product * ((counts[letter] * (counts[letter] - 1)) / (15 * 14)),
        1,
      );
      assertClose(cardWinProbability(draws, WinRule.DIAGONAL_LINE), 2 * one - both);
    }
  });
});

describe('simulação de Monte Carlo', () => {
  const CARDS_PER_CASE = 20000;
  const cases = [
    [WinRule.HORIZONTAL_LINE, [12, 20, 30]],
    [WinRule.VERTICAL_LINE, [20, 30, 40]],
    [WinRule.DIAGONAL_LINE, [12, 20, 30]],
    [WinRule.ANY_LINE, [8, 15, 22]],
    [WinRule.FULL_CARD, [50, 60, 68]],
  ];

  for (const [rule, drawSizes] of cases) {
    test(`confere o cálculo exato para ${rule}`, () => {
      const random = createSeededRandom(rule.length * 7919);
      for (const drawSize of drawSizes) {
        const draws = shuffle(ALL_BALL_NUMBERS, random).slice(0, drawSize);
        const drawn = new Set(draws);
        let winners = 0;
        for (let card = 0; card < CARDS_PER_CASE; card += 1) {
          if (cardWins(generateCard(random), drawn, rule)) winners += 1;
        }
        const exact = cardWinProbability(draws, rule);
        const simulated = winners / CARDS_PER_CASE;
        const tolerance = 4.5 * Math.sqrt((exact * (1 - exact)) / CARDS_PER_CASE) + 0.002;
        assert.ok(
          Math.abs(simulated - exact) <= tolerance,
          `${rule} com ${drawSize} bolas: exato ${exact.toFixed(4)}, simulado ${simulated.toFixed(4)}`,
        );
      }
    });
  }
});

describe('estimateWinProbability', () => {
  const draws = [3, 7, 18, 22, 33, 40, 51, 58, 64, 70, 9, 27];

  test('combina cartelas independentes: 1 − (1 − p)^n', () => {
    const single = cardWinProbability(draws, WinRule.ANY_LINE);
    assertClose(estimateWinProbability({ draws, winRule: WinRule.ANY_LINE, cardCount: 1 }), single);
    assertClose(estimateWinProbability({ draws, winRule: WinRule.ANY_LINE, cardCount: 30 }), 1 - (1 - single) ** 30);
  });

  test('cresce com a quantidade de cartelas', () => {
    const chances = [1, 10, 100].map((cardCount) => estimateWinProbability({ draws, winRule: WinRule.ANY_LINE, cardCount }));
    assert.ok(chances[0] < chances[1] && chances[1] < chances[2], chances.join(' < '));
  });

  test('mantém precisão com chances muito pequenas', () => {
    const fewDraws = [1, 16, 46, 61];
    const single = cardWinProbability(fewDraws, WinRule.HORIZONTAL_LINE);
    assert.ok(single > 0 && single < 1e-4);
    assertClose(estimateWinProbability({ draws: fewDraws, winRule: WinRule.HORIZONTAL_LINE, cardCount: 2 }), 2 * single - single ** 2);
  });

  test('exige uma quantidade válida de cartelas', () => {
    for (const cardCount of [0, -1, 2.5, null]) {
      assert.throws(() => estimateWinProbability({ draws, winRule: WinRule.ANY_LINE, cardCount }), RangeError);
    }
  });
});

function assertClose(actual, expected, tolerance = 1e-12) {
  assert.ok(Math.abs(actual - expected) <= tolerance, `esperado ${expected}, obtido ${actual}`);
}

/**
 * Oráculo independente do módulo de produção: sorteia uma cartela tradicional
 * (5 números distintos por coluna, centro livre) e confere a regra célula a célula.
 */
function generateCard(random) {
  const columns = LETTERS.map((letter) => shuffle(numbersForLetter(letter), random).slice(0, 5));
  return Array.from({ length: 5 }, (_, row) => columns.map((column) => column[row]));
}

function cardWins(card, drawn, rule) {
  const marked = (row, column) => (row === 2 && column === 2) || drawn.has(card[row][column]);
  const indexes = [0, 1, 2, 3, 4];
  const anyRow = indexes.some((row) => indexes.every((column) => marked(row, column)));
  const anyColumn = indexes.some((column) => indexes.every((row) => marked(row, column)));
  const anyDiagonal = indexes.every((index) => marked(index, index)) || indexes.every((index) => marked(index, 4 - index));
  switch (rule) {
    case WinRule.HORIZONTAL_LINE: return anyRow;
    case WinRule.VERTICAL_LINE: return anyColumn;
    case WinRule.DIAGONAL_LINE: return anyDiagonal;
    case WinRule.ANY_LINE: return anyRow || anyColumn || anyDiagonal;
    case WinRule.FULL_CARD: return indexes.every((row) => indexes.every((column) => marked(row, column)));
    default: throw new Error(`Regra sem oráculo: ${rule}`);
  }
}
