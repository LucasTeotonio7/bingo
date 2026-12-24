import assert from 'node:assert/strict';
import { test } from 'node:test';

import { FREE_CELL, WinRule, isWinRule, minimumBallsToWin, winPatternsFor } from '../js/domain/card.js';

test('cada regra tem a quantidade esperada de padrões', () => {
  assert.equal(winPatternsFor(WinRule.HORIZONTAL_LINE).length, 5);
  assert.equal(winPatternsFor(WinRule.VERTICAL_LINE).length, 5);
  assert.equal(winPatternsFor(WinRule.DIAGONAL_LINE).length, 2);
  assert.equal(winPatternsFor(WinRule.ANY_LINE).length, 12);
  assert.equal(winPatternsFor(WinRule.FULL_CARD).length, 1);
});

test('o espaço livre do centro não faz parte de nenhum padrão', () => {
  for (const rule of Object.values(WinRule)) {
    for (const pattern of winPatternsFor(rule)) {
      assert.equal(pattern.includes(FREE_CELL), false, rule);
    }
  }
  assert.deepEqual(winPatternsFor(WinRule.HORIZONTAL_LINE)[2], [10, 11, 13, 14]);
  assert.deepEqual(winPatternsFor(WinRule.DIAGONAL_LINE), [[0, 6, 18, 24], [4, 8, 16, 20]]);
  assert.equal(winPatternsFor(WinRule.FULL_CARD)[0].length, 24);
});

test('minimumBallsToWin considera o espaço livre', () => {
  assert.equal(minimumBallsToWin(WinRule.HORIZONTAL_LINE), 4);
  assert.equal(minimumBallsToWin(WinRule.VERTICAL_LINE), 4);
  assert.equal(minimumBallsToWin(WinRule.DIAGONAL_LINE), 4);
  assert.equal(minimumBallsToWin(WinRule.ANY_LINE), 4);
  assert.equal(minimumBallsToWin(WinRule.FULL_CARD), 24);
});

test('regras desconhecidas são rejeitadas', () => {
  assert.equal(isWinRule('corners'), false);
  assert.equal(isWinRule('toString'), false);
  assert.equal(isWinRule(undefined), false);
  assert.throws(() => winPatternsFor('corners'), RangeError);
});
