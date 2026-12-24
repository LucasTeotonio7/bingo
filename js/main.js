import { BingoRuleError, BingoStatus } from './domain/bingo.js';
import { getCurrentMatch, navigate, refreshRoute, startRouter } from './router.js';
import { StorageError, findBingo, onExternalChange } from './storage.js';
import { showToast } from './ui/toast.js';
import { mountCreateBingoView, mountEditBingoView } from './views/bingo-form-view.js';
import { mountBingoListView } from './views/bingo-list-view.js';
import { mountGameView } from './views/game-view.js';
import { mountMenuView } from './views/menu-view.js';
import { mountErrorView, mountNotFoundView } from './views/message-view.js';
import { mountReadyView } from './views/ready-view.js';
import { mountResultsView } from './views/results-view.js';
import { mountWinnerView } from './views/winner-view.js';

/**
 * Cada tela recebe o contêiner e os parâmetros da rota e pode devolver uma função de limpeza.
 * Formulários marcam keepOnExternalChange para não perder o que está sendo digitado
 * quando outra aba altera os dados salvos.
 */
const ROUTES = [
  { path: '/', mount: mountMenuView },
  { path: '/criar', mount: mountCreateBingoView, keepOnExternalChange: true },
  { path: '/bingos', mount: mountBingoListView },
  { path: '/bingos/:id', mount: mountBingoByStatus },
  { path: '/bingos/:id/editar', mount: mountEditBingoView, keepOnExternalChange: true },
  { path: '/bingos/:id/ganhador', mount: mountWinnerView, keepOnExternalChange: true },
];

const container = document.getElementById('app');
let unmountCurrentView = null;

window.addEventListener('error', (event) => handleUncaughtError(event.error));
window.addEventListener('unhandledrejection', (event) => handleUncaughtError(event.reason));
onExternalChange(() => {
  if (!getCurrentMatch()?.route.keepOnExternalChange) refreshRoute();
});
startRouter(ROUTES, renderRoute);

function renderRoute(match) {
  unmountCurrentView?.();
  unmountCurrentView = null;
  container.replaceChildren();
  window.scrollTo(0, 0);

  if (match === null) {
    navigate('/', { replace: true });
    return;
  }
  try {
    unmountCurrentView = match.route.mount(container, match.params) ?? null;
  } catch (error) {
    console.error(error);
    container.replaceChildren();
    mountErrorView(container, error, () => navigate('/'));
  }
  moveFocusToView();
}

/** O mesmo endereço mostra o resumo, o sorteio ou o resultado, conforme o estado do bingo. */
function mountBingoByStatus(target, { id }) {
  const bingo = findBingo(id);
  if (bingo === null) return mountNotFoundView(target);

  switch (bingo.status) {
    case BingoStatus.NOT_STARTED:
      return mountReadyView(target, bingo);
    case BingoStatus.IN_PROGRESS:
    case BingoStatus.VERIFYING:
      return mountGameView(target, bingo);
    case BingoStatus.FINISHED:
      return mountResultsView(target, bingo);
    default:
      throw new RangeError(`Estado de bingo desconhecido: ${bingo.status}.`);
  }
}

/** Leva o foco ao título da nova tela, a menos que ela já tenha focado um campo. */
function moveFocusToView() {
  if (container.contains(document.activeElement)) return;
  container.querySelector('h1')?.focus({ preventScroll: true });
}

/** Erros não tratados nas ações das telas viram um aviso, em vez de uma tela travada em silêncio. */
function handleUncaughtError(error) {
  if (error instanceof BingoRuleError) {
    // Em geral, outra aba alterou este bingo: avisamos e redesenhamos com o estado salvo.
    showToast(error.message, 'error');
    refreshRoute();
  } else if (error instanceof StorageError) {
    showToast(error.message, 'error');
  } else {
    showToast('Algo deu errado. Seus bingos continuam salvos; recarregue a página se a tela não responder.', 'error');
  }
}
