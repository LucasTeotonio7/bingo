import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import {
  ALL_BALL_NUMBERS,
  ballLabel,
  countByLetter,
  isBallNumber,
  letterForNumber,
  numbersForLetter,
} from '../js/domain/balls.js';

describe('letterForNumber', () => {
  test('identifica a letra nos limites de cada coluna', () => {
    const expectations = { 1: 'B', 15: 'B', 16: 'I', 30: 'I', 31: 'N', 45: 'N', 46: 'G', 60: 'G', 61: 'O', 75: 'O' };
    for (const [number, letter] of Object.entries(expectations)) {
      assert.equal(letterForNumber(Number(number)), letter, `bola ${number}`);
    }
  });

  test('rejeita números fora do globo', () => {
    for (const invalid of [0, 76, -1, 1.5, Number.NaN, '5']) {
      assert.throws(() => letterForNumber(invalid), RangeError);
    }
  });
});

test('isBallNumber aceita só inteiros de 1 a 75', () => {
  assert.equal(isBallNumber(1), true);
  assert.equal(isBallNumber(75), true);
  assert.equal(isBallNumber(0), false);
  assert.equal(isBallNumber(76), false);
  assert.equal(isBallNumber(10.5), false);
  assert.equal(isBallNumber('10'), false);
});

test('ballLabel junta letra e número sem quebra de linha', () => {
  assert.equal(ballLabel(52), 'G\u00a052');
});

test('numbersForLetter devolve os 15 números da coluna', () => {
  assert.deepEqual(numbersForLetter('N'), Array.from({ length: 15 }, (_, index) => 31 + index));
  assert.throws(() => numbersForLetter('X'), RangeError);
});

test('countByLetter conta todas as letras, inclusive as zeradas', () => {
  assert.deepEqual(countByLetter([1, 2, 16, 75]), { B: 2, I: 1, N: 0, G: 0, O: 1 });
  assert.deepEqual(countByLetter(ALL_BALL_NUMBERS), { B: 15, I: 15, N: 15, G: 15, O: 15 });
});
