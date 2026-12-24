import assert from 'node:assert/strict';
import { test } from 'node:test';

import { formatDateTime, formatDuration, formatInteger, formatNameList, formatPercent, formatProbability } from '../js/ui/format.js';

test('formatPercent usa vírgula decimal', () => {
  assert.equal(formatPercent(0.16), '16%');
  assert.equal(formatPercent(0.345), '34,5%');
});

test('formatProbability não arredonda para impossível nem para garantido', () => {
  assert.equal(formatProbability(0), '0%');
  assert.equal(formatProbability(0.0004), '< 0,1%');
  assert.equal(formatProbability(0.42), '42%');
  assert.equal(formatProbability(0.9996), '> 99,9%');
  assert.equal(formatProbability(1), '100%');
});

test('formatDuration mostra horas, minutos e segundos', () => {
  assert.equal(formatDuration(0), '00:00:00');
  assert.equal(formatDuration(65_999), '00:01:05');
  assert.equal(formatDuration((2 * 3600 + 3 * 60 + 4) * 1000), '02:03:04');
});

test('formatInteger separa milhares com ponto', () => {
  assert.equal(formatInteger(10000), '10.000');
});

test('formatDateTime usa data e hora locais', () => {
  const local = new Date(2026, 11, 24, 21, 5);
  assert.equal(formatDateTime(local.toISOString()), '24/12/2026 às 21:05');
});

test('formatNameList junta nomes com vírgula e "e"', () => {
  assert.equal(formatNameList(['Maria']), 'Maria');
  assert.equal(formatNameList(['Maria', 'João']), 'Maria e João');
  assert.equal(formatNameList(['Ana', 'Bia', 'Caio']), 'Ana, Bia e Caio');
});
