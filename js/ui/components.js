/** Peças visuais reaproveitadas pelas telas: bolas, painel de 75 bolas, métricas e afins. */

import { BALLS_PER_LETTER, LETTERS, ballLabel, countByLetter, letterForNumber, numbersForLetter } from '../domain/balls.js';
import { getDrawProgress, getElapsedMs, getRemainingCardCount } from '../domain/bingo.js';
import { CARD_SIZE, FREE_CELL, WinRule } from '../domain/card.js';
import { estimateWinProbability } from '../domain/probability.js';
import { cloneTemplate, collectRefs, createElement } from './dom.js';
import { formatDuration, formatInteger, formatPercent, formatProbability } from './format.js';
import { STATUS_LABELS, winRuleOption } from './labels.js';

/**
 * Bola de bingo: esfera na cor da letra com a face branca mostrando letra e número.
 * @param {number | null} number null mostra a bola vazia ("?")
 * @param {'hero' | 'small' | 'mini'} [variant]
 */
export function createBall(number, variant = 'small') {
  const ball = createElement('span', { className: `ball ball--${variant}`, attributes: { role: 'img' } });
  const face = createElement('span', { className: 'ball__face' });
  face.append(createElement('span', { className: 'ball__letter' }), createElement('span', { className: 'ball__number' }));
  ball.append(face);
  setBall(ball, number);
  return ball;
}

/**
 * @param {HTMLElement} ball elemento criado por createBall
 * @param {number | null} number
 */
export function setBall(ball, number) {
  const letter = number === null ? '' : letterForNumber(number);
  ball.dataset.letter = letter;
  ball.querySelector('.ball__letter').textContent = letter;
  ball.querySelector('.ball__number').textContent = number === null ? '?' : String(number);
  ball.setAttribute('aria-label', number === null ? 'Nenhuma bola sorteada' : `Bola ${ballLabel(number)}`);
}

/**
 * Lista de bolas pequenas (por exemplo, as últimas sorteadas).
 * @param {HTMLElement} list elemento <ol> ou <ul>
 * @param {number[]} numbers
 */
export function renderBallList(list, numbers, variant = 'small') {
  list.replaceChildren(...numbers.map((number) => {
    const item = createElement('li');
    item.append(createBall(number, variant));
    return item;
  }));
}

/**
 * Ordem cronológica completa, com a posição de cada bola.
 * @param {HTMLElement} list elemento <ol>
 * @param {number[]} draws
 */
export function renderHistory(list, draws) {
  list.replaceChildren(...draws.map((number, index) => {
    const item = createElement('li', { className: 'history__item' });
    item.append(
      createElement('span', { className: 'history__position', text: `${index + 1}ª` }),
      createBall(number, 'mini'),
    );
    return item;
  }));
}

/**
 * Painel com as 75 bolas agrupadas por letra. O contador de cada linha mostra a
 * distribuição das sorteadas por letra.
 * @returns {{ element: HTMLElement, update: (draws: number[]) => void }}
 */
export function createBoard() {
  const element = createElement('div', { className: 'board' });
  const cells = new Map();
  const rows = new Map();

  for (const letter of LETTERS) {
    const row = createElement('div', { className: 'board__row', attributes: { role: 'img' } });
    row.dataset.letter = letter;
    const header = createElement('div', { className: 'board__header', attributes: { 'aria-hidden': 'true' } });
    const count = createElement('span', { className: 'board__count' });
    header.append(createElement('span', { className: 'board__letter', text: letter }), count);
    row.append(header);
    for (const number of numbersForLetter(letter)) {
      const cell = createElement('span', { className: 'board__cell', text: String(number), attributes: { 'aria-hidden': 'true' } });
      cells.set(number, cell);
      row.append(cell);
    }
    rows.set(letter, { row, count });
    element.append(row);
  }

  function update(draws) {
    const drawn = new Set(draws);
    const current = draws.at(-1);
    for (const [number, cell] of cells) {
      cell.classList.toggle('is-drawn', drawn.has(number));
      cell.classList.toggle('is-current', number === current);
    }
    const counts = countByLetter(draws);
    for (const [letter, { row, count }] of rows) {
      count.textContent = `${counts[letter]}/${BALLS_PER_LETTER}`;
      const drawnNumbers = numbersForLetter(letter).filter((number) => drawn.has(number));
      row.setAttribute(
        'aria-label',
        `Letra ${letter}: ${counts[letter]} de ${BALLS_PER_LETTER} sorteadas${drawnNumbers.length ? ` (${drawnNumbers.join(', ')})` : ''}`,
      );
    }
  }

  return { element, update };
}

/** @param {string} status um dos valores de BingoStatus */
export function createStatusBadge(status) {
  return createElement('span', { className: `status-badge status-badge--${status}`, text: STATUS_LABELS[status] });
}

/**
 * Imagem da premiação. Se não carregar, mostra um aviso no lugar da imagem quebrada.
 * @param {string} url URL http(s) já validada
 * @param {string} prizeName
 * @param {{ onError?: () => void }} [options] onError permite esconder o bloco inteiro
 */
export function createPrizeImage(url, prizeName, { onError } = {}) {
  const figure = createElement('figure', { className: 'prize-image is-loading' });
  const image = createElement('img', {
    className: 'prize-image__img',
    attributes: { alt: `Imagem da premiação: ${prizeName}`, decoding: 'async', referrerpolicy: 'no-referrer' },
  });
  image.addEventListener('load', () => figure.classList.remove('is-loading'));
  image.addEventListener('error', () => {
    figure.classList.remove('is-loading');
    figure.classList.add('has-error');
    image.replaceWith(createElement('figcaption', {
      className: 'prize-image__error',
      text: 'Não foi possível carregar a imagem da premiação.',
    }));
    onError?.();
  });
  image.src = url;
  figure.append(image);
  return figure;
}

/** Células destacadas na miniatura de cada regra: só ilustram a direção das linhas. */
const RULE_PREVIEW_CELLS = (() => {
  const middle = Math.floor(CARD_SIZE / 2);
  const line = (cellAtStep) => Array.from({ length: CARD_SIZE }, (_, step) => cellAtStep(step));
  const middleRow = line((step) => middle * CARD_SIZE + step);
  const middleColumn = line((step) => step * CARD_SIZE + middle);
  const diagonals = [
    ...line((step) => step * CARD_SIZE + step),
    ...line((step) => step * CARD_SIZE + (CARD_SIZE - 1 - step)),
  ];
  return {
    [WinRule.HORIZONTAL_LINE]: middleRow,
    [WinRule.VERTICAL_LINE]: middleColumn,
    [WinRule.DIAGONAL_LINE]: diagonals,
    [WinRule.ANY_LINE]: [...middleRow, ...middleColumn, ...diagonals],
    [WinRule.FULL_CARD]: Array.from({ length: CARD_SIZE * CARD_SIZE }, (_, cell) => cell),
  };
})();

/** Miniatura de cartela ilustrando a regra (as linhas desenhadas passam pelo centro). */
export function createRulePreview(winRule) {
  const preview = createElement('span', { className: 'rule-preview', attributes: { 'aria-hidden': 'true' } });
  const marked = new Set(RULE_PREVIEW_CELLS[winRule]);
  for (let cell = 0; cell < CARD_SIZE * CARD_SIZE; cell += 1) {
    const classes = ['rule-preview__cell'];
    if (cell === FREE_CELL) classes.push('is-free');
    else if (marked.has(cell)) classes.push('is-marked');
    preview.append(createElement('span', { className: classes.join(' ') }));
  }
  return preview;
}

/**
 * Métricas do sorteio. A probabilidade só aparece quando a quantidade de cartelas foi informada.
 * @returns {{ element: HTMLElement, update: (bingo: object, now?: Date) => void, updateDuration: (bingo: object, now?: Date) => void }}
 */
export function createStatsPanel() {
  const element = cloneTemplate('tpl-stats');
  const refs = collectRefs(element);

  function updateDuration(bingo, now = new Date()) {
    const elapsed = getElapsedMs(bingo, now);
    refs.duration.textContent = elapsed === null ? '—' : formatDuration(elapsed);
  }

  /** Conta só as cartelas ainda no jogo: as de quem já ganhou saem. Sem cartelas, o bloco some. */
  function updateProbability(bingo) {
    const cardCount = getRemainingCardCount(bingo);
    refs.probabilityTile.hidden = cardCount === null || cardCount === 0;
    if (refs.probabilityTile.hidden) return;
    const probability = estimateWinProbability({ ...bingo, cardCount });
    refs.probability.textContent = formatProbability(probability);
    refs.probabilityMeter.style.setProperty('--fill', String(probability));
    const cards = cardCount === 1 ? '1 cartela aleatória' : `${formatInteger(cardCount)} cartelas aleatórias`;
    const inPlay = bingo.winners.length > 0 ? ' ainda no jogo' : '';
    refs.probabilityNote.textContent = `Estimativa para ${cards}${inPlay} e a regra `
      + `“${winRuleOption(bingo.winRule).label}”. Não confirma que existe um ganhador.`;
  }

  function update(bingo, now = new Date()) {
    const progress = getDrawProgress(bingo.draws);
    refs.drawn.textContent = formatInteger(progress.drawn);
    refs.remaining.textContent = formatInteger(progress.remaining);
    refs.progress.textContent = formatPercent(progress.ratio);
    refs.progressMeter.style.setProperty('--fill', String(progress.ratio));
    updateDuration(bingo, now);
    updateProbability(bingo);
  }

  return { element, update, updateDuration };
}

/**
 * Distribuição das bolas sorteadas por letra: uma barra por letra, de 0 a 15.
 * @param {number[]} draws
 */
export function createDistribution(draws) {
  const counts = countByLetter(draws);
  const list = createElement('ul', { className: 'distribution' });
  for (const letter of LETTERS) {
    const item = createElement('li', { className: 'distribution__item' });
    item.dataset.letter = letter;
    const meter = createElement('span', { className: 'meter meter--letter', attributes: { 'aria-hidden': 'true' } });
    meter.style.setProperty('--fill', String(counts[letter] / BALLS_PER_LETTER));
    item.append(
      createElement('span', { className: 'distribution__letter', text: letter }),
      meter,
      createElement('span', { className: 'distribution__value', text: String(counts[letter]) }),
    );
    list.append(item);
  }
  return list;
}

/**
 * Nome do ganhador e em qual bola ganhou.
 * @param {import('../domain/bingo.js').Winner} winner
 */
export function createWinnerItem(winner) {
  const item = createElement('li', { className: 'winner-list__item' });
  item.append(
    createElement('span', { className: 'winner-list__name', text: winner.name }),
    createElement('span', { className: 'winner-list__ball', text: `na ${winner.drawCount}ª bola` }),
  );
  return item;
}
