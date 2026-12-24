import { isActive } from '../domain/bingo.js';
import { listBingos } from '../storage.js';
import { createStatusBadge } from '../ui/components.js';
import { cloneTemplate, collectRefs, createElement } from '../ui/dom.js';

/** Tela inicial: criar bingo, meus bingos e atalho para retomar o que está em jogo. */
export function mountMenuView(container) {
  const view = cloneTemplate('tpl-menu');
  const refs = collectRefs(view);
  const bingos = listBingos();

  refs.bingoCount.textContent = describeCount(bingos.length);

  const activeBingos = bingos.filter(isActive);
  refs.resumePanel.hidden = activeBingos.length === 0;
  refs.resumeList.append(...activeBingos.map(createResumeLink));

  container.append(view);
}

function describeCount(count) {
  if (count === 0) return 'Nenhum bingo cadastrado ainda.';
  return count === 1 ? '1 bingo cadastrado.' : `${count} bingos cadastrados.`;
}

function createResumeLink(bingo) {
  const item = createElement('li');
  const link = createElement('a', { className: 'resume-link', attributes: { href: `#/bingos/${bingo.id}` } });
  link.append(
    createElement('span', { className: 'resume-link__name', text: bingo.name }),
    createStatusBadge(bingo.status),
    createElement('span', { className: 'resume-link__action', text: 'Retomar →' }),
  );
  item.append(link);
  return item;
}
