import { BingoStatus, registerWinners, validateWinnerName } from '../domain/bingo.js';
import { navigate } from '../router.js';
import { findBingo, updateBingo } from '../storage.js';
import { createWinnerItem } from '../ui/components.js';
import { cloneTemplate, collectRefs, createElement, setInvalid } from '../ui/dom.js';
import { formatNameList } from '../ui/format.js';
import { winRuleOption } from '../ui/labels.js';
import { showToast } from '../ui/toast.js';
import { mountNotFoundView } from './message-view.js';

/**
 * Registra quem ganhou na conferência atual (um ou mais nomes). Quem opera escolhe se o bingo
 * continua, para os próximos prêmios, ou se encerra.
 */
export function mountWinnerView(container, { id }) {
  const bingo = findBingo(id);
  if (bingo === null) {
    mountNotFoundView(container);
    return;
  }
  if (bingo.status !== BingoStatus.VERIFYING) {
    navigate(`/bingos/${id}`, { replace: true });
    return;
  }

  const view = cloneTemplate('tpl-winner');
  const refs = collectRefs(view);
  let nextFieldId = 1;

  refs.bingoName.textContent = bingo.name;
  refs.rule.textContent = winRuleOption(bingo.winRule).label;
  refs.prize.textContent = bingo.prize;
  refs.backLink.href = `#/bingos/${id}`;
  renderPreviousWinners(refs, bingo.winners);
  addNameField();

  refs.addButton.addEventListener('click', () => addNameField().focus());
  refs.form.addEventListener('submit', (event) => {
    event.preventDefault();
    // Enter num campo envia pelo primeiro botão, "continuar": encerrar exige o clique, pois não tem volta.
    const finish = event.submitter?.value === 'finish';
    const names = validateNameFields();
    if (names === null) return;
    updateBingo(id, (current) => registerWinners(current, names, { finish }));
    const who = formatNameList(names);
    showToast(finish ? `Bingo finalizado! Parabéns, ${who}!` : `Parabéns, ${who}! O sorteio continua.`, 'success');
    navigate(`/bingos/${id}`);
  });

  container.append(view);
  nameInputs()[0].focus();

  function addNameField() {
    const field = cloneTemplate('tpl-winner-field');
    const fieldRefs = collectRefs(field);
    const inputId = `winner-name-${nextFieldId}`;
    nextFieldId += 1;
    fieldRefs.label.htmlFor = inputId;
    fieldRefs.input.id = inputId;
    fieldRefs.error.id = `${inputId}-error`;
    fieldRefs.input.setAttribute('aria-describedby', fieldRefs.error.id);
    fieldRefs.removeButton.addEventListener('click', () => {
      field.remove();
      updateFieldLabels();
      nameInputs().at(-1).focus();
    });
    refs.fields.append(field);
    updateFieldLabels();
    return fieldRefs.input;
  }

  /** Um campo: "Nome do ganhador", sem botão de remover. Vários: numerados e removíveis. */
  function updateFieldLabels() {
    const fields = [...refs.fields.children];
    fields.forEach((field, index) => {
      const label = field.querySelector('.field__label');
      const removeButton = field.querySelector('button');
      const number = fields.length > 1 ? ` ${index + 1}` : '';
      label.replaceChildren(
        `Nome do ganhador${number} `,
        createElement('span', { className: 'field__required', text: '*', attributes: { 'aria-hidden': 'true' } }),
      );
      removeButton.hidden = fields.length === 1;
      removeButton.setAttribute('aria-label', `Remover ganhador${number}`);
    });
  }

  /** @returns {string[] | null} nomes válidos, ou null depois de mostrar os erros */
  function validateNameFields() {
    let firstInvalid = null;
    const names = nameInputs().map((input) => {
      const result = validateWinnerName(input.value);
      const error = input.closest('.winner-field').querySelector('.field__error');
      error.textContent = result.ok ? '' : result.error;
      setInvalid(input, !result.ok);
      if (!result.ok) firstInvalid ??= input;
      return result.ok ? result.value : null;
    });
    if (firstInvalid !== null) {
      firstInvalid.focus();
      return null;
    }
    return names;
  }

  function nameInputs() {
    return [...refs.fields.querySelectorAll('input')];
  }
}

function renderPreviousWinners(refs, winners) {
  refs.previous.hidden = winners.length === 0;
  refs.previousList.replaceChildren(...winners.map(createWinnerItem));
}
