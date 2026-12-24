/**
 * Persistência dos bingos no localStorage do navegador.
 *
 * Toda alteração relê os dados salvos antes de gravar (ler → alterar → gravar). Assim,
 * com a aplicação aberta em duas abas, uma não sobrescreve o que a outra acabou de salvar.
 */

export const STORAGE_KEY = 'bingo-recreativo';
const SCHEMA_VERSION = 1;

export const StorageFailure = Object.freeze({
  UNAVAILABLE: 'unavailable',
  CORRUPTED: 'corrupted',
  WRITE_FAILED: 'write-failed',
  NOT_FOUND: 'not-found',
});

export class StorageError extends Error {
  /**
   * @param {string} message mensagem para o usuário
   * @param {string} failure um dos valores de StorageFailure
   * @param {unknown} [cause]
   */
  constructor(message, failure, cause) {
    super(message, { cause });
    this.name = 'StorageError';
    this.failure = failure;
  }
}

/** @returns {import('./domain/bingo.js').Bingo[]} */
export function listBingos() {
  return readBingos();
}

/**
 * @param {string} id
 * @returns {import('./domain/bingo.js').Bingo | null} null quando não existe bingo com esse id
 */
export function findBingo(id) {
  return readBingos().find((bingo) => bingo.id === id) ?? null;
}

/** Insere um bingo novo ou substitui o existente com o mesmo id. */
export function saveBingo(bingo) {
  const bingos = readBingos();
  const index = bingos.findIndex((stored) => stored.id === bingo.id);
  if (index === -1) {
    bingos.push(bingo);
  } else {
    bingos[index] = bingo;
  }
  writeBingos(bingos);
  return bingo;
}

/**
 * Aplica uma alteração à versão salva mais recente do bingo e grava o resultado.
 * Erros lançados pela alteração (regras do jogo) se propagam e nada é gravado.
 * @param {string} id
 * @param {(bingo: import('./domain/bingo.js').Bingo) => import('./domain/bingo.js').Bingo} change
 */
export function updateBingo(id, change) {
  const bingos = readBingos();
  const index = bingos.findIndex((stored) => stored.id === id);
  if (index === -1) {
    throw new StorageError('Este bingo não foi encontrado nos dados salvos.', StorageFailure.NOT_FOUND);
  }
  const updated = change(bingos[index]);
  bingos[index] = updated;
  writeBingos(bingos);
  return updated;
}

/**
 * Avisa quando outra aba ou janela altera os bingos salvos.
 * @param {() => void} callback
 * @returns {() => void} função que cancela o aviso
 */
export function onExternalChange(callback) {
  const listener = (event) => {
    if (event.key === STORAGE_KEY || event.key === null) callback();
  };
  window.addEventListener('storage', listener);
  return () => window.removeEventListener('storage', listener);
}

/**
 * Recomeça com a lista vazia quando os dados estão ilegíveis. O conteúdo anterior
 * fica guardado numa chave de backup, para recuperação manual se necessário.
 * @returns {string | null} a chave do backup, ou null se não havia nada salvo
 */
export function resetStoredData() {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (raw === null) return null;
  const backupKey = `${STORAGE_KEY}:backup:${new Date().toISOString()}`;
  localStorage.setItem(backupKey, raw);
  localStorage.removeItem(STORAGE_KEY);
  return backupKey;
}

function readBingos() {
  let raw;
  try {
    raw = localStorage.getItem(STORAGE_KEY);
  } catch (error) {
    throw new StorageError(
      'O navegador bloqueou o armazenamento local. Verifique se cookies e dados de sites estão permitidos.',
      StorageFailure.UNAVAILABLE,
      error,
    );
  }
  if (raw === null) return [];

  const corrupted = (cause) => new StorageError(
    'Os bingos salvos neste navegador estão ilegíveis.',
    StorageFailure.CORRUPTED,
    cause,
  );
  let payload;
  try {
    payload = JSON.parse(raw);
  } catch (error) {
    throw corrupted(error);
  }
  if (payload?.version !== SCHEMA_VERSION || !Array.isArray(payload.bingos)) {
    throw corrupted();
  }
  return payload.bingos;
}

function writeBingos(bingos) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: SCHEMA_VERSION, bingos }));
  } catch (error) {
    throw new StorageError(
      'Não foi possível salvar no armazenamento local do navegador.',
      StorageFailure.WRITE_FAILED,
      error,
    );
  }
}
