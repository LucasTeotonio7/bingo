import { TOTAL_BALLS, ballLabel } from '../domain/balls.js';
import {
  BingoStatus,
  DrawMode,
  canStartVerification,
  canUndoLastBall,
  drawRandomBall,
  parseBallInput,
  pickRandomBall,
  registerManualBall,
  rejectClaim,
  startVerification,
  undoLastBall,
} from '../domain/bingo.js';
import { minimumBallsToWin } from '../domain/card.js';
import { navigate } from '../router.js';
import { updateBingo } from '../storage.js';
import {
  createBall,
  createBoard,
  createPrizeImage,
  createStatsPanel,
  createStatusBadge,
  renderBallList,
  renderHistory,
  setBall,
} from '../ui/components.js';
import { cloneTemplate, collectRefs, replayAnimation, setInvalid } from '../ui/dom.js';
import { winRuleOption } from '../ui/labels.js';
import { showToast } from '../ui/toast.js';

/** Duração da animação do globo virtual antes de revelar a bola. */
const DRAW_ANIMATION_MS = 3000;
/** Intervalo entre os números que "giram" na bola durante a animação. */
const ROLLING_STEP_MS = 90;
const RECENT_BALLS_COUNT = 5;
const FALSE_POSITIVE_FEEDBACK_MS = 3500;
const CLOCK_TICK_MS = 1000;

/**
 * Tela de execução de um bingo em andamento ou em apuração, pensada para TV e projetor.
 * @param {HTMLElement} container
 * @param {import('../domain/bingo.js').Bingo} initialBingo
 * @returns {() => void} limpa timers e listeners ao sair da tela
 */
export function mountGameView(container, initialBingo) {
  let bingo = initialBingo;
  let isDrawing = false;
  let rollingTimer;
  let revealTimer;
  let feedbackTimer;

  const view = cloneTemplate('tpl-game');
  const refs = collectRefs(view);
  const isManual = bingo.drawMode === DrawMode.MANUAL;
  const ruleLabel = winRuleOption(bingo.winRule).label;
  const currentBall = createBall(null, 'hero');
  const board = createBoard();
  const stats = createStatsPanel();

  refs.currentBall.replaceWith(currentBall);
  refs.board.append(board.element);
  refs.stats.append(stats.element);
  refs.name.textContent = bingo.name;
  refs.prize.textContent = bingo.prize;
  refs.winnersCount.hidden = bingo.winners.length === 0;
  refs.winnersCount.textContent = bingo.winners.length === 1
    ? ' · 1 ganhador até agora'
    : ` · ${bingo.winners.length} ganhadores até agora`;
  refs.ruleLabel.textContent = ruleLabel;
  renderPrizeMedia();

  refs.manualForm.hidden = !isManual;
  refs.drawButton.hidden = isManual;
  refs.manualForm.addEventListener('submit', handleManualEntry);
  refs.undoButton.addEventListener('click', handleUndo);
  refs.drawButton.addEventListener('click', startDrawAnimation);
  refs.verifyButton.addEventListener('click', handleVerify);
  refs.confirmWinnerButton.addEventListener('click', () => navigate(`/bingos/${bingo.id}/ganhador`));
  refs.falsePositiveButton.addEventListener('click', handleFalsePositive);
  const stopFullscreenSync = bindFullscreenToggle(refs.fullscreenButton, refs.fullscreenLabel);
  const clock = setInterval(() => stats.updateDuration(bingo), CLOCK_TICK_MS);

  container.append(view);
  render();
  if (bingo.status === BingoStatus.IN_PROGRESS) focusDrawControl();

  return () => {
    clearInterval(clock);
    clearInterval(rollingTimer);
    clearTimeout(revealTimer);
    clearTimeout(feedbackTimer);
    stopFullscreenSync();
  };

  function render() {
    const isVerifying = bingo.status === BingoStatus.VERIFYING;
    const current = bingo.draws.at(-1) ?? null;
    const previous = bingo.draws.slice(0, -1).slice(-RECENT_BALLS_COUNT).reverse();

    view.classList.toggle('is-verifying', isVerifying);
    refs.status.replaceChildren(createStatusBadge(bingo.status));
    refs.verificationBanner.hidden = !isVerifying;

    setBall(currentBall, current);
    refs.currentCaption.textContent = current === null
      ? 'Aguardando a primeira bola'
      : `${bingo.draws.length}ª bola sorteada`;
    renderBallList(refs.recentBalls, previous);
    refs.recentEmpty.hidden = previous.length > 0;

    board.update(bingo.draws);
    stats.update(bingo);
    renderHistory(refs.history, bingo.draws);
    refs.historyEmpty.hidden = bingo.draws.length > 0;
    renderControls();
    // Por último: os controles mudam de altura e, com eles, a área visível da lista.
    refs.history.scrollTop = refs.history.scrollHeight;
  }

  function renderControls() {
    const isVerifying = bingo.status === BingoStatus.VERIFYING;
    const allDrawn = bingo.draws.length >= TOTAL_BALLS;

    refs.drawControls.hidden = isVerifying;
    refs.verificationActions.hidden = !isVerifying;
    refs.ballInput.disabled = allDrawn;
    refs.registerButton.disabled = allDrawn;
    refs.drawButton.disabled = isDrawing || allDrawn;
    refs.verifyButton.disabled = isDrawing || !canStartVerification(bingo);
    renderUndoButton();
    refs.verifyHint.textContent = describeVerifyAvailability();
    if (allDrawn) {
      showDrawMessage(`Todas as ${TOTAL_BALLS} bolas já foram sorteadas. Confira as cartelas para encontrar o ganhador.`, 'info');
    }
  }

  function renderUndoButton() {
    refs.undoButton.hidden = !canUndoLastBall(bingo);
    if (refs.undoButton.hidden) return;
    refs.undoButton.textContent = `↶ Desfazer ${ballLabel(bingo.draws.at(-1))}`;
  }

  /** Corrige um número digitado errado; pede confirmação para não desfazer por engano. */
  function handleUndo() {
    const label = ballLabel(bingo.draws.at(-1));
    if (!window.confirm(`Desfazer a bola ${label}? Ela sai do painel e pode ser registrada de novo.`)) return;
    bingo = updateBingo(bingo.id, (current) => undoLastBall(current));
    showDrawMessage(`Bola ${label} desfeita.`, 'info');
    render();
    announce(`Bola ${label} desfeita.`);
    refs.ballInput.focus();
  }

  function describeVerifyAvailability() {
    const minimum = minimumBallsToWin(bingo.winRule);
    if (bingo.draws.length < minimum) {
      return `Disponível a partir da ${minimum}ª bola sorteada.`;
    }
    return 'Alguém gritou bingo? Pause e confira.';
  }

  function handleManualEntry(event) {
    event.preventDefault();
    const input = refs.ballInput;
    const result = parseBallInput(input.value, bingo.draws);
    if (!result.ok) {
      showDrawMessage(result.error, 'error');
      setInvalid(input, true);
      replayAnimation(input, 'is-shaking');
      input.select();
      return;
    }
    bingo = updateBingo(bingo.id, (current) => registerManualBall(current, result.value));
    input.value = '';
    setInvalid(input, false);
    showDrawMessage(`Bola ${ballLabel(result.value)} registrada.`, 'success');
    render();
    revealCurrentBall();
    input.focus();
  }

  function startDrawAnimation() {
    if (isDrawing) return;
    isDrawing = true;
    view.classList.add('is-drawing');
    currentBall.classList.remove('is-revealed');
    currentBall.classList.add('is-rolling');
    refs.currentCaption.textContent = 'Sorteando…';
    showDrawMessage('', 'info');
    renderControls();
    rollingTimer = setInterval(() => setBall(currentBall, pickRandomBall(bingo.draws)), ROLLING_STEP_MS);
    revealTimer = setTimeout(finishDrawAnimation, DRAW_ANIMATION_MS);
  }

  /** O número só é escolhido e salvo aqui: recarregar durante a animação não registra bola alguma. */
  function finishDrawAnimation() {
    clearInterval(rollingTimer);
    isDrawing = false;
    view.classList.remove('is-drawing');
    currentBall.classList.remove('is-rolling');
    bingo = updateBingo(bingo.id, (current) => drawRandomBall(current));
    showDrawMessage(`Saiu a bola ${ballLabel(bingo.draws.at(-1))}!`, 'success');
    render();
    revealCurrentBall();
    refs.drawButton.focus();
  }

  function handleVerify() {
    bingo = updateBingo(bingo.id, (current) => startVerification(current));
    showDrawMessage('', 'info');
    render();
    announce('Conferência iniciada. Os sorteios estão suspensos.');
    refs.confirmWinnerButton.focus();
  }

  function handleFalsePositive() {
    bingo = updateBingo(bingo.id, (current) => rejectClaim(current));
    render();
    clearTimeout(feedbackTimer);
    refs.falsePositiveFlash.hidden = false;
    replayAnimation(refs.falsePositiveFlash, 'is-visible');
    feedbackTimer = setTimeout(() => {
      refs.falsePositiveFlash.hidden = true;
    }, FALSE_POSITIVE_FEEDBACK_MS);
    announce('Falso positivo: a cartela não atende à regra. O sorteio continua.');
    focusDrawControl();
  }

  function revealCurrentBall() {
    replayAnimation(currentBall, 'is-revealed');
    announce(`Bola ${ballLabel(bingo.draws.at(-1))}`);
  }

  /** Miniatura no cabeçalho; se a imagem não carregar, some sem deixar espaço vazio. */
  function renderPrizeMedia() {
    refs.prizeMedia.hidden = bingo.prizeImageUrl === null;
    if (bingo.prizeImageUrl === null) return;
    const hideMedia = () => {
      refs.prizeMedia.hidden = true;
    };
    refs.prizeMedia.append(createPrizeImage(bingo.prizeImageUrl, bingo.prize, { onError: hideMedia }));
  }

  function showDrawMessage(text, type) {
    refs.drawMessage.textContent = text;
    refs.drawMessage.dataset.type = type;
  }

  function announce(text) {
    refs.announcer.textContent = text;
  }

  function focusDrawControl() {
    (isManual ? refs.ballInput : refs.drawButton).focus({ preventScroll: true });
  }
}

/**
 * Liga o botão de tela cheia e mantém o texto em dia (inclusive quando o usuário sai com Esc).
 * @returns {() => void} remove o listener global
 */
function bindFullscreenToggle(button, label) {
  if (!document.fullscreenEnabled) {
    button.hidden = true;
    return () => {};
  }
  const syncLabel = () => {
    label.textContent = document.fullscreenElement ? 'Sair da tela cheia' : 'Tela cheia';
  };
  button.addEventListener('click', () => {
    const request = document.fullscreenElement
      ? document.exitFullscreen()
      : document.documentElement.requestFullscreen();
    request.catch(() => showToast('O navegador não permitiu a tela cheia. Tente a tecla F11.', 'error'));
  });
  document.addEventListener('fullscreenchange', syncLabel);
  syncLabel();
  return () => document.removeEventListener('fullscreenchange', syncLabel);
}
