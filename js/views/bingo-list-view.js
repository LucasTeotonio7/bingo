import { TOTAL_BALLS } from '../domain/balls.js';
import { BingoStatus, startBingo } from '../domain/bingo.js';
import { navigate } from '../router.js';
import { listBingos, updateBingo } from '../storage.js';
import { createStatusBadge } from '../ui/components.js';
import { cloneTemplate, collectRefs, createElement } from '../ui/dom.js';
import { formatDateTime, formatNameList } from '../ui/format.js';
import { drawModeOption, winRuleOption } from '../ui/labels.js';

/** Bingos que pedem ação aparecem primeiro; dentro de cada estado, os mais recentes. */
const STATUS_ORDER = [BingoStatus.VERIFYING, BingoStatus.IN_PROGRESS, BingoStatus.NOT_STARTED, BingoStatus.FINISHED];

export function mountBingoListView(container) {
  const view = cloneTemplate('tpl-bingo-list');
  const refs = collectRefs(view);
  const bingos = [...listBingos()].sort(compareForListing);

  refs.emptyState.hidden = bingos.length > 0;
  refs.list.append(...bingos.map(createBingoCard));
  container.append(view);
}

function compareForListing(first, second) {
  const byStatus = STATUS_ORDER.indexOf(first.status) - STATUS_ORDER.indexOf(second.status);
  return byStatus !== 0 ? byStatus : second.createdAt.localeCompare(first.createdAt);
}

function createBingoCard(bingo) {
  const card = cloneTemplate('tpl-bingo-card');
  const refs = collectRefs(card);
  const isFinished = bingo.status === BingoStatus.FINISHED;

  card.dataset.status = bingo.status;
  refs.name.textContent = bingo.name;
  refs.status.replaceWith(createStatusBadge(bingo.status));
  refs.prize.textContent = bingo.prize;
  refs.mode.textContent = drawModeOption(bingo.drawMode).shortLabel;
  refs.rule.textContent = winRuleOption(bingo.winRule).label;
  refs.draws.textContent = `${bingo.draws.length} de ${TOTAL_BALLS}`;
  refs.winnerRow.hidden = bingo.winners.length === 0;
  refs.winnerLabel.textContent = bingo.winners.length === 1 ? 'Ganhador' : 'Ganhadores';
  refs.winner.textContent = formatNameList(bingo.winners.map((winner) => winner.name));
  refs.dateLabel.textContent = isFinished ? 'Encerrado em' : 'Criado em';
  refs.date.textContent = formatDateTime(isFinished ? bingo.finishedAt : bingo.createdAt);
  refs.actions.append(...createActions(bingo));
  return card;
}

function createActions(bingo) {
  const link = (text, path, className = 'button') => createElement('a', { className, text, attributes: { href: `#${path}` } });

  switch (bingo.status) {
    case BingoStatus.NOT_STARTED: {
      const start = createElement('button', { className: 'button button--primary', text: '▶ Iniciar', attributes: { type: 'button' } });
      start.addEventListener('click', () => {
        updateBingo(bingo.id, (current) => startBingo(current));
        navigate(`/bingos/${bingo.id}`);
      });
      return [start, link('Editar', `/bingos/${bingo.id}/editar`, 'button button--ghost')];
    }
    case BingoStatus.IN_PROGRESS:
      return [link('Retomar', `/bingos/${bingo.id}`, 'button button--primary')];
    case BingoStatus.VERIFYING:
      return [link('Retomar conferência', `/bingos/${bingo.id}`, 'button button--verify-soft')];
    case BingoStatus.FINISHED:
      return [link('Ver resultados', `/bingos/${bingo.id}`)];
    default:
      throw new RangeError(`Estado de bingo desconhecido: ${bingo.status}.`);
  }
}
