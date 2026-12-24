import { startBingo } from '../domain/bingo.js';
import { navigate } from '../router.js';
import { updateBingo } from '../storage.js';
import { createPrizeImage, createRulePreview, createStatusBadge } from '../ui/components.js';
import { cloneTemplate, collectRefs } from '../ui/dom.js';
import { formatDateTime, formatInteger } from '../ui/format.js';
import { drawModeOption, winRuleOption } from '../ui/labels.js';

/**
 * Resumo de um bingo ainda não iniciado: iniciar agora, editar ou voltar ao menu.
 * @param {HTMLElement} container
 * @param {import('../domain/bingo.js').Bingo} bingo
 */
export function mountReadyView(container, bingo) {
  const view = cloneTemplate('tpl-ready');
  const refs = collectRefs(view);
  const mode = drawModeOption(bingo.drawMode);
  const rule = winRuleOption(bingo.winRule);

  refs.status.replaceWith(createStatusBadge(bingo.status));
  refs.name.textContent = bingo.name;
  refs.prize.textContent = bingo.prize;
  if (bingo.prizeImageUrl) {
    refs.prizeMedia.append(createPrizeImage(bingo.prizeImageUrl, bingo.prize));
  }
  refs.modeLabel.textContent = mode.label;
  refs.modeDescription.textContent = mode.description;
  refs.rulePreview.replaceWith(createRulePreview(bingo.winRule));
  refs.ruleLabel.textContent = `${rule.label}: ${rule.description.toLowerCase()}`;
  refs.cardCount.textContent = bingo.cardCount === null
    ? 'Não informada (sem estimativa de probabilidade)'
    : formatInteger(bingo.cardCount);
  refs.createdAt.textContent = formatDateTime(bingo.createdAt);
  refs.editLink.href = `#/bingos/${bingo.id}/editar`;

  refs.startButton.addEventListener('click', () => {
    updateBingo(bingo.id, (current) => startBingo(current));
    navigate(`/bingos/${bingo.id}`);
  });

  container.append(view);
}
