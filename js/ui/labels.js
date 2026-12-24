/** Textos exibidos para estados, tipos de bingo e regras de vitória. */

import { BingoStatus, DrawMode } from '../domain/bingo.js';
import { WinRule } from '../domain/card.js';

export const STATUS_LABELS = Object.freeze({
  [BingoStatus.NOT_STARTED]: 'Não iniciado',
  [BingoStatus.IN_PROGRESS]: 'Em andamento',
  [BingoStatus.VERIFYING]: 'Em apuração',
  [BingoStatus.FINISHED]: 'Finalizado',
});

export const DRAW_MODE_OPTIONS = Object.freeze([
  {
    value: DrawMode.MANUAL,
    label: 'Manual — Globo físico',
    shortLabel: 'Globo físico',
    description:
      'O sorteio acontece no globo físico, pelas mãos do organizador. Você digita cada número '
      + 'retirado e o sistema funciona como painel: exibe a bola, guarda o histórico e calcula as métricas.',
  },
  {
    value: DrawMode.AUTOMATIC,
    label: 'Automático — Globo virtual',
    shortLabel: 'Globo virtual',
    description:
      'O próprio sistema sorteia as bolas ao acaso, com animação de suspense e sem repetir números. '
      + 'Não é possível digitar números nesta modalidade.',
  },
]);

export const WIN_RULE_OPTIONS = Object.freeze([
  { value: WinRule.HORIZONTAL_LINE, label: 'Linha horizontal', description: 'Completar qualquer uma das 5 linhas.' },
  { value: WinRule.VERTICAL_LINE, label: 'Linha vertical', description: 'Completar qualquer uma das 5 colunas.' },
  { value: WinRule.DIAGONAL_LINE, label: 'Linha diagonal', description: 'Completar uma das 2 diagonais.' },
  { value: WinRule.ANY_LINE, label: 'Qualquer linha', description: 'Vale linha horizontal, vertical ou diagonal.' },
  { value: WinRule.FULL_CARD, label: 'Cartela cheia', description: 'Marcar todos os 24 números da cartela.' },
]);

/** @param {string} mode */
export function drawModeOption(mode) {
  return findOption(DRAW_MODE_OPTIONS, mode, 'Tipo de bingo');
}

/** @param {string} rule */
export function winRuleOption(rule) {
  return findOption(WIN_RULE_OPTIONS, rule, 'Regra de vitória');
}

function findOption(options, value, kind) {
  const option = options.find((candidate) => candidate.value === value);
  if (!option) {
    throw new RangeError(`${kind} desconhecido: ${value}.`);
  }
  return option;
}
