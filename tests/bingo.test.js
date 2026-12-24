import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { ALL_BALL_NUMBERS } from '../js/domain/balls.js';
import {
  BingoRuleError,
  BingoStatus,
  DrawMode,
  canStartVerification,
  canUndoLastBall,
  createBingo,
  drawRandomBall,
  getDrawProgress,
  getElapsedMs,
  getRemainingCardCount,
  getRemainingNumbers,
  isActive,
  parseBallInput,
  pickRandomBall,
  registerManualBall,
  registerWinners,
  rejectClaim,
  startBingo,
  startVerification,
  undoLastBall,
  updateBingoDetails,
  validateBingoDetails,
  validateWinnerName,
} from '../js/domain/bingo.js';
import { WinRule } from '../js/domain/card.js';

const START = new Date('2026-12-24T20:00:00.000Z');

const validInput = {
  name: '  Bingo   de Natal ',
  prize: 'Cesta de chocolates',
  prizeImageUrl: '',
  drawMode: DrawMode.MANUAL,
  winRule: WinRule.ANY_LINE,
  cardCount: '',
};

function newBingo(overrides = {}) {
  const result = validateBingoDetails({ ...validInput, ...overrides });
  assert.equal(result.ok, true, JSON.stringify(result.errors));
  return createBingo(result.value, { id: 'bingo-1', now: START });
}

function startedBingo(overrides = {}) {
  return startBingo(newBingo(overrides), START);
}

function withManualDraws(bingo, numbers) {
  return numbers.reduce(registerManualBall, bingo);
}

describe('validateBingoDetails', () => {
  test('normaliza os textos e converte os campos opcionais', () => {
    const result = validateBingoDetails({
      ...validInput,
      prizeImageUrl: ' https://exemplo.com/premio.png ',
      cardCount: ' 30 ',
    });
    assert.deepEqual(result, {
      ok: true,
      value: {
        name: 'Bingo de Natal',
        prize: 'Cesta de chocolates',
        prizeImageUrl: 'https://exemplo.com/premio.png',
        drawMode: DrawMode.MANUAL,
        winRule: WinRule.ANY_LINE,
        cardCount: 30,
      },
    });
  });

  test('campos opcionais vazios viram null', () => {
    const result = validateBingoDetails(validInput);
    assert.equal(result.ok, true);
    assert.equal(result.value.prizeImageUrl, null);
    assert.equal(result.value.cardCount, null);
  });

  test('aponta todos os campos obrigatórios ausentes', () => {
    const result = validateBingoDetails({});
    assert.equal(result.ok, false);
    assert.deepEqual(Object.keys(result.errors).sort(), ['drawMode', 'name', 'prize', 'winRule']);
  });

  test('rejeita URLs de imagem que não sejam http ou https', () => {
    for (const url of ['imagem.png', 'ftp://exemplo.com/a.png', 'javascript:alert(1)', 'https://']) {
      const result = validateBingoDetails({ ...validInput, prizeImageUrl: url });
      assert.equal(result.ok, false, url);
      assert.ok(result.errors.prizeImageUrl, url);
    }
  });

  test('aceita só quantidades inteiras de cartelas entre 1 e 10.000', () => {
    for (const cardCount of ['0', '-3', '2.5', 'abc', '10001']) {
      const result = validateBingoDetails({ ...validInput, cardCount });
      assert.equal(result.ok, false, cardCount);
      assert.ok(result.errors.cardCount, cardCount);
    }
    assert.equal(validateBingoDetails({ ...validInput, cardCount: '10000' }).ok, true);
  });

  test('limita o tamanho do nome e da premiação', () => {
    const result = validateBingoDetails({ ...validInput, name: 'a'.repeat(81), prize: 'b'.repeat(121) });
    assert.equal(result.ok, false);
    assert.ok(result.errors.name);
    assert.ok(result.errors.prize);
  });

  test('rejeita tipo de bingo e regra desconhecidos', () => {
    const result = validateBingoDetails({ ...validInput, drawMode: 'robot', winRule: 'corners' });
    assert.equal(result.ok, false);
    assert.ok(result.errors.drawMode);
    assert.ok(result.errors.winRule);
  });
});

describe('cadastro e início', () => {
  test('um bingo novo começa não iniciado e sem bolas', () => {
    const bingo = newBingo();
    assert.equal(bingo.id, 'bingo-1');
    assert.equal(bingo.status, BingoStatus.NOT_STARTED);
    assert.deepEqual(bingo.draws, []);
    assert.equal(bingo.createdAt, START.toISOString());
    assert.equal(bingo.startedAt, null);
    assert.equal(isActive(bingo), false);
  });

  test('cria identificadores únicos quando nenhum é informado', () => {
    const details = validateBingoDetails(validInput).value;
    assert.notEqual(createBingo(details).id, createBingo(details).id);
  });

  test('o cadastro pode ser editado antes do início', () => {
    const edited = updateBingoDetails(newBingo(), { ...validateBingoDetails(validInput).value, prize: 'Panetone' });
    assert.equal(edited.prize, 'Panetone');
    assert.equal(edited.id, 'bingo-1');
  });

  test('iniciar registra o horário e bloqueia a edição', () => {
    const bingo = startedBingo();
    assert.equal(bingo.status, BingoStatus.IN_PROGRESS);
    assert.equal(bingo.startedAt, START.toISOString());
    assert.equal(isActive(bingo), true);
    assert.throws(() => updateBingoDetails(bingo, validateBingoDetails(validInput).value), BingoRuleError);
    assert.throws(() => startBingo(bingo), BingoRuleError);
  });
});

describe('modo manual', () => {
  test('parseBallInput aceita inteiros de 1 a 75 ainda não registrados', () => {
    assert.deepEqual(parseBallInput(' 7 ', []), { ok: true, value: 7 });
    assert.deepEqual(parseBallInput('75', [1, 2]), { ok: true, value: 75 });
  });

  test('parseBallInput explica cada entrada inválida', () => {
    for (const raw of ['', '   ', 'abc', '12.5', '-3', '1e2']) {
      const result = parseBallInput(raw, []);
      assert.equal(result.ok, false, raw);
      assert.match(result.error, /Digite/, raw);
    }
    for (const raw of ['0', '76', '100']) {
      const result = parseBallInput(raw, []);
      assert.equal(result.ok, false, raw);
      assert.match(result.error, /não existe/, raw);
    }
  });

  test('parseBallInput rejeita número repetido informando quando ele saiu', () => {
    const result = parseBallInput('16', [3, 16]);
    assert.equal(result.ok, false);
    assert.equal(result.error, 'A bola I\u00a016 já foi registrada (foi a 2ª).');
  });

  test('registra as bolas na ordem em que saíram', () => {
    const bingo = withManualDraws(startedBingo(), [12, 47, 3]);
    assert.deepEqual(bingo.draws, [12, 47, 3]);
  });

  test('não registra bola repetida nem fora do intervalo', () => {
    const bingo = withManualDraws(startedBingo(), [12]);
    assert.throws(() => registerManualBall(bingo, 12), BingoRuleError);
    assert.throws(() => registerManualBall(bingo, 76), RangeError);
  });

  test('não aceita registros antes do início', () => {
    assert.throws(() => registerManualBall(newBingo(), 5), BingoRuleError);
  });

  test('não sorteia pelo sistema no globo físico', () => {
    assert.throws(() => drawRandomBall(startedBingo()), BingoRuleError);
  });

  test('desfaz a última bola registrada, que pode ser registrada de novo', () => {
    const bingo = withManualDraws(startedBingo(), [12, 47, 3]);
    assert.equal(canUndoLastBall(bingo), true);
    const undone = undoLastBall(bingo);
    assert.deepEqual(undone.draws, [12, 47]);
    assert.deepEqual(registerManualBall(undone, 3).draws, [12, 47, 3]);
  });

  test('não desfaz sem bolas, fora do andamento nem no globo virtual', () => {
    const empty = startedBingo();
    const verifying = startVerification(withManualDraws(startedBingo(), [1, 2, 3, 4]));
    const automatic = drawRandomBall(startedBingo({ drawMode: DrawMode.AUTOMATIC }), () => 0);
    for (const bingo of [empty, verifying, automatic]) {
      assert.equal(canUndoLastBall(bingo), false);
      assert.throws(() => undoLastBall(bingo), BingoRuleError);
    }
  });

  test('não desfaz bolas que já contam para um ganhador registrado', () => {
    const verifying = startVerification(withManualDraws(startedBingo(), [1, 2, 3, 4]));
    const continued = registerWinners(verifying, ['Maria'], { finish: false });
    assert.equal(canUndoLastBall(continued), false);
    assert.throws(() => undoLastBall(continued), BingoRuleError);

    const nextBall = registerManualBall(continued, 5);
    assert.deepEqual(undoLastBall(nextBall).draws, [1, 2, 3, 4]);
  });
});

describe('modo automático', () => {
  test('nunca repete bolas e para quando todas saíram', () => {
    let bingo = startedBingo({ drawMode: DrawMode.AUTOMATIC });
    for (let draw = 0; draw < 75; draw += 1) {
      bingo = drawRandomBall(bingo);
    }
    assert.deepEqual([...bingo.draws].sort((a, b) => a - b), ALL_BALL_NUMBERS);
    assert.throws(() => drawRandomBall(bingo), /Todas as 75 bolas/);
  });

  test('sorteia apenas entre as bolas restantes', () => {
    const draws = ALL_BALL_NUMBERS.filter((number) => number !== 40 && number !== 41);
    assert.equal(pickRandomBall(draws, () => 0), 40);
    assert.equal(pickRandomBall(draws, () => 0.99), 41);
    assert.equal(pickRandomBall(ALL_BALL_NUMBERS, () => 0.5), null);
    assert.deepEqual(getRemainingNumbers(draws), [40, 41]);
  });

  test('não permite inserção manual no globo virtual', () => {
    assert.throws(() => registerManualBall(startedBingo({ drawMode: DrawMode.AUTOMATIC }), 5), BingoRuleError);
  });
});

describe('apuração', () => {
  test('só libera a conferência com bolas suficientes para a regra', () => {
    const line = withManualDraws(startedBingo(), [1, 2, 3]);
    assert.equal(canStartVerification(line), false);
    assert.throws(() => startVerification(line), BingoRuleError);
    assert.equal(canStartVerification(registerManualBall(line, 4)), true);

    const fullCard = withManualDraws(startedBingo({ winRule: WinRule.FULL_CARD }), ALL_BALL_NUMBERS.slice(0, 23));
    assert.equal(canStartVerification(fullCard), false);
    assert.equal(canStartVerification(registerManualBall(fullCard, 24)), true);
  });

  test('suspende sorteios e registros durante a conferência', () => {
    const manual = startVerification(withManualDraws(startedBingo(), [1, 2, 3, 4]));
    assert.equal(manual.status, BingoStatus.VERIFYING);
    assert.equal(isActive(manual), true);
    assert.throws(() => registerManualBall(manual, 5), BingoRuleError);

    let automatic = startedBingo({ drawMode: DrawMode.AUTOMATIC });
    for (let draw = 0; draw < 4; draw += 1) automatic = drawRandomBall(automatic);
    assert.throws(() => drawRandomBall(startVerification(automatic)), BingoRuleError);
  });

  test('falso positivo devolve o bingo ao andamento e libera os sorteios', () => {
    const verifying = startVerification(withManualDraws(startedBingo(), [1, 2, 3, 4]));
    const resumed = rejectClaim(verifying);
    assert.equal(resumed.status, BingoStatus.IN_PROGRESS);
    assert.deepEqual(registerManualBall(resumed, 5).draws, [1, 2, 3, 4, 5]);
    assert.throws(() => rejectClaim(resumed), BingoRuleError);
  });
});

describe('ganhadores e encerramento', () => {
  const registeredAt = new Date('2026-12-24T21:15:30.000Z');

  function verifyingBingo() {
    return startVerification(withManualDraws(startedBingo(), [5, 20, 35, 50, 65]));
  }

  test('exige o nome de cada ganhador', () => {
    assert.deepEqual(validateWinnerName('  Maria   Silva '), { ok: true, value: 'Maria Silva' });
    assert.equal(validateWinnerName('   ').ok, false);
    assert.equal(validateWinnerName('x'.repeat(81)).ok, false);
    assert.throws(() => registerWinners(verifyingBingo(), [], { finish: true }), BingoRuleError);
    assert.throws(() => registerWinners(verifyingBingo(), ['Maria', ' '], { finish: true }), BingoRuleError);
  });

  test('registra todos os ganhadores da rodada com a bola em que ganharam', () => {
    const bingo = registerWinners(verifyingBingo(), [' Maria ', 'João'], { finish: false, now: registeredAt });
    assert.deepEqual(bingo.winners, [
      { name: 'Maria', drawCount: 5, registeredAt: registeredAt.toISOString() },
      { name: 'João', drawCount: 5, registeredAt: registeredAt.toISOString() },
    ]);
  });

  test('continuar devolve o bingo ao sorteio com as mesmas bolas', () => {
    const continued = registerWinners(verifyingBingo(), ['Maria'], { finish: false, now: registeredAt });
    assert.equal(continued.status, BingoStatus.IN_PROGRESS);
    assert.equal(continued.finishedAt, null);
    assert.deepEqual(registerManualBall(continued, 70).draws, [5, 20, 35, 50, 65, 70]);
  });

  test('ganhadores de rodadas diferentes se acumulam', () => {
    const first = registerWinners(verifyingBingo(), ['Maria'], { finish: false, now: registeredAt });
    const second = registerWinners(startVerification(registerManualBall(first, 70)), ['Ana'], { finish: true, now: registeredAt });
    assert.deepEqual(second.winners.map(({ name, drawCount }) => [name, drawCount]), [['Maria', 5], ['Ana', 6]]);
  });

  test('encerrar finaliza o bingo e preserva o histórico', () => {
    const finished = registerWinners(verifyingBingo(), ['Maria'], { finish: true, now: registeredAt });
    assert.equal(finished.status, BingoStatus.FINISHED);
    assert.equal(finished.finishedAt, registeredAt.toISOString());
    assert.deepEqual(finished.draws, [5, 20, 35, 50, 65]);
    assert.equal(isActive(finished), false);
  });

  test('só registra ganhadores durante a apuração', () => {
    assert.throws(() => registerWinners(startedBingo(), ['Maria'], { finish: true }), BingoRuleError);
  });

  test('um bingo finalizado não pode ser editado, reiniciado nem receber bolas', () => {
    const finished = registerWinners(verifyingBingo(), ['Maria'], { finish: true, now: registeredAt });
    const details = validateBingoDetails(validInput).value;
    assert.throws(() => updateBingoDetails(finished, details), BingoRuleError);
    assert.throws(() => startBingo(finished), BingoRuleError);
    assert.throws(() => registerManualBall(finished, 70), BingoRuleError);
    assert.throws(() => startVerification(finished), BingoRuleError);
    assert.throws(() => rejectClaim(finished), BingoRuleError);
    assert.throws(() => registerWinners(finished, ['João'], { finish: true }), BingoRuleError);
  });

  test('as cartelas de quem já ganhou saem da conta da probabilidade', () => {
    assert.equal(getRemainingCardCount(verifyingBingo()), null);
    const withCards = startVerification(withManualDraws(startedBingo({ cardCount: '3' }), [1, 2, 3, 4]));
    assert.equal(getRemainingCardCount(withCards), 3);
    const afterTwo = registerWinners(withCards, ['Ana', 'Bia'], { finish: false });
    assert.equal(getRemainingCardCount(afterTwo), 1);
    const afterFour = registerWinners(startVerification(afterTwo), ['Caio', 'Davi'], { finish: false });
    assert.equal(getRemainingCardCount(afterFour), 0);
  });
});

describe('métricas', () => {
  test('getDrawProgress conta sorteadas, restantes e percentual', () => {
    assert.deepEqual(getDrawProgress([]), { drawn: 0, remaining: 75, ratio: 0 });
    assert.deepEqual(getDrawProgress([1, 2, 3]), { drawn: 3, remaining: 72, ratio: 0.04 });
  });

  test('getElapsedMs mede do início até agora ou até o encerramento', () => {
    assert.equal(getElapsedMs(newBingo(), START), null);
    const bingo = startedBingo();
    assert.equal(getElapsedMs(bingo, new Date('2026-12-24T20:01:05.000Z')), 65_000);

    const finished = registerWinners(
      startVerification(withManualDraws(bingo, [1, 2, 3, 4])),
      ['Ana'],
      { finish: true, now: new Date('2026-12-24T20:30:00.000Z') },
    );
    assert.equal(getElapsedMs(finished, new Date('2027-01-01T00:00:00.000Z')), 30 * 60_000);
  });
});
