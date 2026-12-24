import { getElapsedMs } from '../domain/bingo.js';
import {
  createBoard,
  createDistribution,
  createPrizeImage,
  createRulePreview,
  createStatsPanel,
  createStatusBadge,
  createWinnerItem,
  renderHistory,
} from '../ui/components.js';
import { cloneTemplate, collectRefs } from '../ui/dom.js';
import { formatDateTime, formatDuration, formatInteger } from '../ui/format.js';
import { drawModeOption, winRuleOption } from '../ui/labels.js';

/**
 * Resultado de um bingo finalizado, somente para consulta.
 * @param {HTMLElement} container
 * @param {import('../domain/bingo.js').Bingo} bingo
 */
export function mountResultsView(container, bingo) {
  const view = cloneTemplate('tpl-results');
  const refs = collectRefs(view);
  const stats = createStatsPanel();
  const board = createBoard();

  refs.status.replaceWith(createStatusBadge(bingo.status));
  refs.name.textContent = bingo.name;
  refs.winnersTitle.textContent = bingo.winners.length === 1 ? 'Ganhador' : `Ganhadores (${bingo.winners.length})`;
  refs.winners.replaceChildren(...bingo.winners.map(createWinnerItem));
  refs.prize.textContent = bingo.prize;
  refs.finishedAt.textContent = formatDateTime(bingo.finishedAt);
  refs.finishedAt.setAttribute('datetime', bingo.finishedAt);
  renderPrizeImage(refs.prizeMedia, bingo);

  stats.update(bingo);
  refs.stats.append(stats.element);
  refs.distribution.append(createDistribution(bingo.draws));
  board.update(bingo.draws);
  refs.board.append(board.element);
  renderHistory(refs.history, bingo.draws);

  refs.mode.textContent = drawModeOption(bingo.drawMode).label;
  refs.rulePreview.replaceWith(createRulePreview(bingo.winRule));
  refs.rule.textContent = winRuleOption(bingo.winRule).label;
  refs.cardCount.textContent = bingo.cardCount === null ? 'Não informada' : formatInteger(bingo.cardCount);
  refs.startedAt.textContent = formatDateTime(bingo.startedAt);
  refs.endedAt.textContent = formatDateTime(bingo.finishedAt);
  refs.duration.textContent = formatDuration(getElapsedMs(bingo));

  container.append(view);
}

function renderPrizeImage(target, bingo) {
  target.hidden = bingo.prizeImageUrl === null;
  if (bingo.prizeImageUrl === null) return;
  const hide = () => {
    target.hidden = true;
  };
  target.append(createPrizeImage(bingo.prizeImageUrl, bingo.prize, { onError: hide }));
}
