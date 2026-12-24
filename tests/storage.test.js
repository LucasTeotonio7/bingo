import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';

import { BingoRuleError, createBingo, startBingo } from '../js/domain/bingo.js';
import {
  STORAGE_KEY,
  StorageError,
  StorageFailure,
  findBingo,
  listBingos,
  resetStoredData,
  saveBingo,
  updateBingo,
} from '../js/storage.js';

class MemoryStorage {
  #items = new Map();

  getItem(key) {
    return this.#items.has(key) ? this.#items.get(key) : null;
  }

  setItem(key, value) {
    this.#items.set(key, String(value));
  }

  removeItem(key) {
    this.#items.delete(key);
  }

  keys() {
    return [...this.#items.keys()];
  }
}

const details = {
  name: 'Bingo da família',
  prize: 'Panetone',
  prizeImageUrl: null,
  drawMode: 'manual',
  winRule: 'any-line',
  cardCount: null,
};

beforeEach(() => {
  globalThis.localStorage = new MemoryStorage();
});

test('sem dados salvos a lista é vazia', () => {
  assert.deepEqual(listBingos(), []);
  assert.equal(findBingo('qualquer'), null);
});

test('salva, encontra e substitui bingos pelo id', () => {
  const first = saveBingo(createBingo(details, { id: 'a' }));
  saveBingo(createBingo({ ...details, name: 'Outro' }, { id: 'b' }));
  saveBingo({ ...first, prize: 'Cesta' });

  assert.equal(listBingos().length, 2);
  assert.equal(findBingo('a').prize, 'Cesta');
  assert.equal(findBingo('b').name, 'Outro');
});

test('grava num formato versionado, recuperável após recarregar', () => {
  saveBingo(createBingo(details, { id: 'a' }));
  const payload = JSON.parse(localStorage.getItem(STORAGE_KEY));
  assert.equal(payload.version, 1);
  assert.equal(payload.bingos[0].id, 'a');
});

test('updateBingo aplica a alteração sobre a versão salva mais recente', () => {
  saveBingo(createBingo(details, { id: 'a' }));
  const started = updateBingo('a', (bingo) => startBingo(bingo));
  assert.equal(started.status, 'in-progress');
  assert.equal(findBingo('a').status, 'in-progress');
});

test('updateBingo não grava nada quando a regra do jogo rejeita a alteração', () => {
  saveBingo(startBingo(createBingo(details, { id: 'a' })));
  const before = localStorage.getItem(STORAGE_KEY);
  assert.throws(() => updateBingo('a', (bingo) => startBingo(bingo)), BingoRuleError);
  assert.equal(localStorage.getItem(STORAGE_KEY), before);
});

test('updateBingo avisa quando o bingo não existe', () => {
  assert.throws(
    () => updateBingo('inexistente', (bingo) => bingo),
    (error) => error instanceof StorageError && error.failure === StorageFailure.NOT_FOUND,
  );
});

test('dados ilegíveis geram erro em vez de uma lista vazia silenciosa', () => {
  for (const raw of ['{quebrado', '{"version":99,"bingos":[]}', '{"version":1,"bingos":{}}']) {
    localStorage.setItem(STORAGE_KEY, raw);
    assert.throws(
      () => listBingos(),
      (error) => error instanceof StorageError && error.failure === StorageFailure.CORRUPTED,
      raw,
    );
  }
});

test('resetStoredData guarda um backup antes de limpar', () => {
  localStorage.setItem(STORAGE_KEY, '{quebrado');
  const backupKey = resetStoredData();
  assert.equal(localStorage.getItem(backupKey), '{quebrado');
  assert.deepEqual(listBingos(), []);
  assert.equal(resetStoredData(), null);
});

test('falha ao gravar vira StorageError com a causa original', () => {
  const quotaError = new Error('QuotaExceededError');
  localStorage.setItem = () => {
    throw quotaError;
  };
  assert.throws(
    () => saveBingo(createBingo(details, { id: 'a' })),
    (error) => error instanceof StorageError && error.failure === StorageFailure.WRITE_FAILED && error.cause === quotaError,
  );
});
