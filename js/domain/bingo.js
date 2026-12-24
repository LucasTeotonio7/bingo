import { ALL_BALL_NUMBERS, TOTAL_BALLS, ballLabel, isBallNumber } from './balls.js';
import { isWinRule, minimumBallsToWin } from './card.js';

/**
 * Ciclo de vida de um bingo:
 *
 *   não iniciado ─iniciar─▶ em andamento ─conferir─▶ em apuração ─ganhador─▶ finalizado
 *                                ▲                        │
 *                                └──── falso positivo ────┘
 *
 * As funções são puras: recebem um bingo e devolvem uma cópia atualizada, ou lançam
 * BingoRuleError quando a operação não é permitida no estado atual. Um bingo finalizado
 * não aceita nenhuma transição, o que o torna somente leitura.
 */

export const BingoStatus = Object.freeze({
  NOT_STARTED: 'not-started',
  IN_PROGRESS: 'in-progress',
  VERIFYING: 'verifying',
  FINISHED: 'finished',
});

export const DrawMode = Object.freeze({
  /** Globo físico: o organizador sorteia e registra cada número. */
  MANUAL: 'manual',
  /** Globo virtual: o sistema sorteia as bolas. */
  AUTOMATIC: 'automatic',
});

export const NAME_MAX_LENGTH = 80;
export const PRIZE_MAX_LENGTH = 120;
export const WINNER_NAME_MAX_LENGTH = 80;
export const MAX_CARD_COUNT = 10000;

/** Operação incompatível com o estado do bingo (por exemplo, sortear durante a apuração). */
export class BingoRuleError extends Error {
  constructor(message) {
    super(message);
    this.name = 'BingoRuleError';
  }
}

/**
 * @typedef {object} BingoDetails Dados do cadastro, editáveis até o início do bingo.
 * @property {string} name
 * @property {string} prize
 * @property {string | null} prizeImageUrl
 * @property {string} drawMode um dos valores de DrawMode
 * @property {string} winRule um dos valores de WinRule
 * @property {number | null} cardCount
 */

/**
 * @typedef {object} Winner
 * @property {string} name
 * @property {number} drawCount quantas bolas tinham saído quando a cartela foi confirmada
 * @property {string} registeredAt
 */

/**
 * @typedef {BingoDetails & {
 *   id: string,
 *   status: string,
 *   draws: number[],
 *   createdAt: string,
 *   startedAt: string | null,
 *   finishedAt: string | null,
 *   winners: Winner[],
 * }} Bingo `draws` guarda as bolas na ordem em que saíram; as datas estão em ISO 8601.
 */

/**
 * Valida os valores brutos do formulário de cadastro.
 * @param {Record<string, unknown>} input
 * @returns {{ ok: true, value: BingoDetails } | { ok: false, errors: Record<string, string> }}
 */
export function validateBingoDetails(input) {
  const errors = {};
  const name = normalizeText(input.name);
  const prize = normalizeText(input.prize);
  const imageUrl = parseImageUrl(normalizeText(input.prizeImageUrl));
  const cardCount = parseCardCount(normalizeText(input.cardCount));

  if (name === '') {
    errors.name = 'Informe o nome do bingo.';
  } else if (name.length > NAME_MAX_LENGTH) {
    errors.name = `Use no máximo ${NAME_MAX_LENGTH} caracteres.`;
  }
  if (prize === '') {
    errors.prize = 'Informe a premiação.';
  } else if (prize.length > PRIZE_MAX_LENGTH) {
    errors.prize = `Use no máximo ${PRIZE_MAX_LENGTH} caracteres.`;
  }
  if (!imageUrl.ok) errors.prizeImageUrl = imageUrl.error;
  if (!Object.values(DrawMode).includes(input.drawMode)) errors.drawMode = 'Escolha o tipo de bingo.';
  if (!isWinRule(input.winRule)) errors.winRule = 'Escolha a regra de vitória.';
  if (!cardCount.ok) errors.cardCount = cardCount.error;

  if (Object.keys(errors).length > 0) {
    return { ok: false, errors };
  }
  return {
    ok: true,
    value: {
      name,
      prize,
      prizeImageUrl: imageUrl.value,
      drawMode: /** @type {string} */ (input.drawMode),
      winRule: /** @type {string} */ (input.winRule),
      cardCount: cardCount.value,
    },
  };
}

/**
 * @param {BingoDetails} details dados já validados por validateBingoDetails
 * @param {{ id?: string, now?: Date }} [options]
 * @returns {Bingo}
 */
export function createBingo(details, { id = generateId(), now = new Date() } = {}) {
  return {
    id,
    ...details,
    status: BingoStatus.NOT_STARTED,
    draws: [],
    createdAt: now.toISOString(),
    startedAt: null,
    finishedAt: null,
    winners: [],
  };
}

/**
 * @param {Bingo} bingo
 * @param {BingoDetails} details dados já validados por validateBingoDetails
 * @returns {Bingo}
 */
export function updateBingoDetails(bingo, details) {
  assertStatus(bingo, BingoStatus.NOT_STARTED, 'Este bingo já começou e não pode mais ser editado.');
  return { ...bingo, ...details };
}

/** @param {Bingo} bingo @param {Date} [now] @returns {Bingo} */
export function startBingo(bingo, now = new Date()) {
  assertStatus(bingo, BingoStatus.NOT_STARTED, 'Este bingo já foi iniciado.');
  return { ...bingo, status: BingoStatus.IN_PROGRESS, startedAt: now.toISOString() };
}

/**
 * Valida o número digitado no modo manual.
 * @param {unknown} rawValue texto do campo
 * @param {number[]} draws bolas já registradas
 * @returns {{ ok: true, value: number } | { ok: false, error: string }}
 */
export function parseBallInput(rawValue, draws) {
  const text = String(rawValue ?? '').trim();
  if (text === '') {
    return { ok: false, error: 'Digite o número da bola.' };
  }
  if (!/^\d+$/.test(text)) {
    return { ok: false, error: `Digite apenas números inteiros, de 1 a ${TOTAL_BALLS}.` };
  }
  const number = Number(text);
  if (!isBallNumber(number)) {
    return { ok: false, error: `A bola ${number} não existe. Use números de 1 a ${TOTAL_BALLS}.` };
  }
  const position = draws.indexOf(number);
  if (position !== -1) {
    return { ok: false, error: `A bola ${ballLabel(number)} já foi registrada (foi a ${position + 1}ª).` };
  }
  return { ok: true, value: number };
}

/**
 * Registra uma bola retirada do globo físico.
 * @param {Bingo} bingo
 * @param {number} number número já validado por parseBallInput
 * @returns {Bingo}
 */
export function registerManualBall(bingo, number) {
  if (bingo.drawMode !== DrawMode.MANUAL) {
    throw new BingoRuleError('No globo virtual as bolas são sorteadas pelo sistema.');
  }
  return appendBall(bingo, number);
}

/**
 * Só no globo físico, em andamento, e sem mexer nas bolas com que alguém já ganhou.
 * @param {Bingo} bingo
 */
export function canUndoLastBall(bingo) {
  const ballsUsedByWinners = Math.max(0, ...bingo.winners.map((winner) => winner.drawCount));
  return bingo.drawMode === DrawMode.MANUAL
    && bingo.status === BingoStatus.IN_PROGRESS
    && bingo.draws.length > ballsUsedByWinners;
}

/**
 * Remove a última bola registrada, para corrigir um número digitado errado.
 * @param {Bingo} bingo
 * @returns {Bingo}
 */
export function undoLastBall(bingo) {
  if (!canUndoLastBall(bingo)) {
    throw new BingoRuleError('Não há bola que possa ser desfeita agora.');
  }
  return { ...bingo, draws: bingo.draws.slice(0, -1) };
}

/**
 * Sorteia, no globo virtual, uma bola que ainda não saiu.
 * @param {Bingo} bingo
 * @param {() => number} [random] gerador uniforme em [0, 1)
 * @returns {Bingo}
 */
export function drawRandomBall(bingo, random = Math.random) {
  if (bingo.drawMode !== DrawMode.AUTOMATIC) {
    throw new BingoRuleError('No globo físico as bolas são registradas pelo organizador.');
  }
  const number = pickRandomBall(bingo.draws, random);
  if (number === null) {
    throw new BingoRuleError(`Todas as ${TOTAL_BALLS} bolas já foram sorteadas.`);
  }
  return appendBall(bingo, number);
}

/**
 * @param {number[]} draws
 * @param {() => number} [random] gerador uniforme em [0, 1)
 * @returns {number | null} uma bola ainda não sorteada, ou null quando todas já saíram
 */
export function pickRandomBall(draws, random = Math.random) {
  const remaining = getRemainingNumbers(draws);
  if (remaining.length === 0) return null;
  return remaining[Math.floor(random() * remaining.length)];
}

/** @param {number[]} draws @returns {number[]} */
export function getRemainingNumbers(draws) {
  const drawn = new Set(draws);
  return ALL_BALL_NUMBERS.filter((number) => !drawn.has(number));
}

/**
 * A conferência só faz sentido quando já saíram bolas suficientes para a regra.
 * @param {Bingo} bingo
 */
export function canStartVerification(bingo) {
  return bingo.status === BingoStatus.IN_PROGRESS
    && bingo.draws.length >= minimumBallsToWin(bingo.winRule);
}

/** Suspende os sorteios para conferir uma cartela. @param {Bingo} bingo @returns {Bingo} */
export function startVerification(bingo) {
  assertStatus(bingo, BingoStatus.IN_PROGRESS, 'Só é possível conferir um bingo em andamento.');
  if (!canStartVerification(bingo)) {
    const minimum = minimumBallsToWin(bingo.winRule);
    throw new BingoRuleError(`Ainda não há bolas suficientes: esta regra exige pelo menos ${minimum}.`);
  }
  return { ...bingo, status: BingoStatus.VERIFYING };
}

/** Falso positivo: a cartela não cumpre a regra e o sorteio continua. @param {Bingo} bingo @returns {Bingo} */
export function rejectClaim(bingo) {
  assertStatus(bingo, BingoStatus.VERIFYING, 'Não há nenhuma conferência em andamento.');
  return { ...bingo, status: BingoStatus.IN_PROGRESS };
}

/**
 * @param {unknown} rawValue
 * @returns {{ ok: true, value: string } | { ok: false, error: string }}
 */
export function validateWinnerName(rawValue) {
  const name = normalizeText(rawValue);
  if (name === '') {
    return { ok: false, error: 'Informe o nome do ganhador.' };
  }
  if (name.length > WINNER_NAME_MAX_LENGTH) {
    return { ok: false, error: `Use no máximo ${WINNER_NAME_MAX_LENGTH} caracteres.` };
  }
  return { ok: true, value: name };
}

/**
 * Registra quem ganhou na conferência atual (um ou mais, se bateram na mesma bola).
 * Com `finish`, o bingo termina; sem, volta ao sorteio com as bolas já sorteadas.
 * @param {Bingo} bingo
 * @param {unknown[]} winnerNames
 * @param {{ finish: boolean, now?: Date }} options
 * @returns {Bingo}
 */
export function registerWinners(bingo, winnerNames, { finish, now = new Date() }) {
  assertStatus(bingo, BingoStatus.VERIFYING, 'Só é possível registrar ganhadores durante a apuração.');
  if (!Array.isArray(winnerNames) || winnerNames.length === 0) {
    throw new BingoRuleError('Informe pelo menos um ganhador.');
  }
  const registeredAt = now.toISOString();
  const newWinners = winnerNames.map((rawName) => {
    const name = validateWinnerName(rawName);
    if (!name.ok) throw new BingoRuleError(name.error);
    return { name: name.value, drawCount: bingo.draws.length, registeredAt };
  });
  const winners = [...bingo.winners, ...newWinners];
  return finish
    ? { ...bingo, winners, status: BingoStatus.FINISHED, finishedAt: registeredAt }
    : { ...bingo, winners, status: BingoStatus.IN_PROGRESS };
}

/**
 * Cartelas que ainda disputam: as de quem já ganhou saem do jogo.
 * @param {Bingo} bingo
 * @returns {number | null} null quando a quantidade de cartelas não foi informada
 */
export function getRemainingCardCount(bingo) {
  if (bingo.cardCount === null) return null;
  return Math.max(0, bingo.cardCount - bingo.winners.length);
}

/** Em andamento ou em apuração: um bingo que pode ser retomado. @param {Bingo} bingo */
export function isActive(bingo) {
  return bingo.status === BingoStatus.IN_PROGRESS || bingo.status === BingoStatus.VERIFYING;
}

/** @param {number[]} draws */
export function getDrawProgress(draws) {
  return {
    drawn: draws.length,
    remaining: TOTAL_BALLS - draws.length,
    ratio: draws.length / TOTAL_BALLS,
  };
}

/**
 * Tempo desde o início até o encerramento (ou até agora, se ainda não terminou).
 * @param {Bingo} bingo
 * @param {Date} [now]
 * @returns {number | null} milissegundos, ou null se o bingo não começou
 */
export function getElapsedMs(bingo, now = new Date()) {
  if (bingo.startedAt === null) return null;
  const end = bingo.finishedAt === null ? now : new Date(bingo.finishedAt);
  return Math.max(0, end.getTime() - new Date(bingo.startedAt).getTime());
}

function appendBall(bingo, number) {
  assertCanDraw(bingo);
  if (!isBallNumber(number)) {
    throw new RangeError(`Bola inválida: ${number}.`);
  }
  if (bingo.draws.includes(number)) {
    throw new BingoRuleError(`A bola ${ballLabel(number)} já foi sorteada.`);
  }
  return { ...bingo, draws: [...bingo.draws, number] };
}

function assertCanDraw(bingo) {
  assertStatus(bingo, BingoStatus.IN_PROGRESS, 'Os sorteios estão suspensos: o bingo não está em andamento.');
}

function assertStatus(bingo, expectedStatus, message) {
  if (bingo.status !== expectedStatus) {
    throw new BingoRuleError(message);
  }
}

function normalizeText(value) {
  return String(value ?? '').trim().replace(/\s+/g, ' ');
}

function parseImageUrl(text) {
  if (text === '') return { ok: true, value: null };
  const invalid = { ok: false, error: 'Informe uma URL completa, começando com http:// ou https://.' };
  let url;
  try {
    url = new URL(text);
  } catch {
    return invalid;
  }
  return url.protocol === 'http:' || url.protocol === 'https:' ? { ok: true, value: url.href } : invalid;
}

function parseCardCount(text) {
  if (text === '') return { ok: true, value: null };
  const count = /^\d+$/.test(text) ? Number(text) : Number.NaN;
  if (!Number.isInteger(count) || count < 1 || count > MAX_CARD_COUNT) {
    return { ok: false, error: `Informe um número inteiro de 1 a ${MAX_CARD_COUNT.toLocaleString('pt-BR')}.` };
  }
  return { ok: true, value: count };
}

/** randomUUID só existe em contexto seguro (HTTPS ou localhost); na rede local usamos bytes aleatórios. */
function generateId() {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}
