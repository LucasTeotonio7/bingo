import { StorageError, StorageFailure, resetStoredData } from '../storage.js';
import { cloneTemplate, collectRefs, createElement } from '../ui/dom.js';
import { showToast } from '../ui/toast.js';

/**
 * Tela simples de aviso, com links de saída.
 * @param {HTMLElement} container
 * @param {{ title: string, text: string, links?: { label: string, href: string }[] }} content
 * @returns {Record<string, HTMLElement>} referências, para quem precisar acrescentar ações
 */
export function mountMessageView(container, { title, text, links = [] }) {
  const view = cloneTemplate('tpl-message');
  const refs = collectRefs(view);
  refs.title.textContent = title;
  refs.text.textContent = text;
  refs.actions.append(...links.map(({ label, href }) => createElement('a', { className: 'button', text: label, attributes: { href } })));
  container.append(view);
  return refs;
}

export function mountNotFoundView(container) {
  mountMessageView(container, {
    title: 'Bingo não encontrado',
    text: 'Ele pode ter sido criado em outro navegador: os bingos ficam salvos apenas no navegador em que foram criados.',
    links: [{ label: 'Meus bingos', href: '#/bingos' }, { label: 'Menu principal', href: '#/' }],
  });
}

/**
 * Erro ao montar uma tela. Para dados ilegíveis, oferece recomeçar guardando um backup.
 * @param {HTMLElement} container
 * @param {unknown} error
 * @param {() => void} onRecovered chamado depois de recomeçar com os dados limpos
 */
export function mountErrorView(container, error, onRecovered) {
  const isStorageError = error instanceof StorageError;
  const refs = mountMessageView(container, {
    title: 'Não foi possível abrir esta tela',
    text: isStorageError ? error.message : 'Ocorreu um erro inesperado. Recarregue a página para tentar de novo.',
    links: isStorageError ? [] : [{ label: 'Menu principal', href: '#/' }],
  });

  if (isStorageError && error.failure === StorageFailure.CORRUPTED) {
    const reset = createElement('button', {
      className: 'button button--danger',
      text: 'Recomeçar com a lista vazia',
      attributes: { type: 'button' },
    });
    reset.addEventListener('click', () => {
      const backupKey = resetStoredData();
      showToast(`Dados anteriores guardados em “${backupKey}” no localStorage.`, 'info');
      onRecovered();
    });
    refs.actions.append(reset);
  }
}
