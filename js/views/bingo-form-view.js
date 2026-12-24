import { BingoStatus, createBingo, updateBingoDetails, validateBingoDetails } from '../domain/bingo.js';
import { navigate } from '../router.js';
import { findBingo, saveBingo, updateBingo } from '../storage.js';
import { createPrizeImage, createRulePreview } from '../ui/components.js';
import { cloneTemplate, collectRefs, showFieldErrors } from '../ui/dom.js';
import { DRAW_MODE_OPTIONS, WIN_RULE_OPTIONS } from '../ui/labels.js';
import { showToast } from '../ui/toast.js';
import { mountNotFoundView } from './message-view.js';

const IMAGE_PREVIEW_DELAY_MS = 500;

export function mountCreateBingoView(container) {
  return mountBingoForm(container, null);
}

export function mountEditBingoView(container, { id }) {
  const bingo = findBingo(id);
  if (bingo === null) {
    mountNotFoundView(container);
    return undefined;
  }
  if (bingo.status !== BingoStatus.NOT_STARTED) {
    showToast('Este bingo já começou e não pode mais ser editado.', 'error');
    navigate(`/bingos/${id}`, { replace: true });
    return undefined;
  }
  return mountBingoForm(container, bingo);
}

/**
 * Formulário de cadastro, usado para criar e para editar antes do início.
 * @param {HTMLElement} container
 * @param {import('../domain/bingo.js').Bingo | null} existingBingo
 */
function mountBingoForm(container, existingBingo) {
  const view = cloneTemplate('tpl-bingo-form');
  const refs = collectRefs(view);
  const form = /** @type {HTMLFormElement} */ (refs.form);
  let previewTimer;

  refs.drawModeChoices.append(...DRAW_MODE_OPTIONS.map((option) => createChoice('drawMode', option)));
  refs.winRuleChoices.append(...WIN_RULE_OPTIONS.map((option) => createChoice('winRule', option, createRulePreview(option.value))));

  if (existingBingo) {
    refs.title.textContent = 'Editar bingo';
    refs.submitButton.textContent = 'Salvar alterações';
    refs.cancelLink.href = `#/bingos/${existingBingo.id}`;
    fillForm(form, existingBingo);
    updateImagePreview();
  }

  form.elements.prizeImageUrl.addEventListener('input', () => {
    clearTimeout(previewTimer);
    previewTimer = setTimeout(updateImagePreview, IMAGE_PREVIEW_DELAY_MS);
  });
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const result = validateBingoDetails(Object.fromEntries(new FormData(form)));
    const firstInvalid = showFieldErrors(form, result.ok ? {} : result.errors);
    if (!result.ok) {
      firstInvalid?.focus();
      return;
    }
    if (existingBingo) {
      updateBingo(existingBingo.id, (bingo) => updateBingoDetails(bingo, result.value));
      showToast('Alterações salvas.', 'success');
      navigate(`/bingos/${existingBingo.id}`);
    } else {
      const bingo = saveBingo(createBingo(result.value));
      showToast('Bingo criado! Inicie agora ou volte ao menu.', 'success');
      navigate(`/bingos/${bingo.id}`);
    }
  });

  container.append(view);
  form.elements.name.focus();
  return () => clearTimeout(previewTimer);

  /** Mostra a imagem apenas para URLs http(s) bem formadas; o restante é validado no envio. */
  function updateImagePreview() {
    const url = form.elements.prizeImageUrl.value.trim();
    const prize = form.elements.prize.value.trim() || 'prêmio';
    refs.imagePreview.replaceChildren();
    if (/^https?:\/\/\S+$/i.test(url)) {
      refs.imagePreview.append(createPrizeImage(url, prize));
    }
  }
}

function createChoice(fieldName, option, preview) {
  const choice = cloneTemplate('tpl-choice');
  const refs = collectRefs(choice);
  refs.input.name = fieldName;
  refs.input.value = option.value;
  refs.title.textContent = option.label;
  refs.description.textContent = option.description;
  if (preview) refs.preview.replaceWith(preview);
  else refs.preview.remove();
  return choice;
}

function fillForm(form, bingo) {
  form.elements.name.value = bingo.name;
  form.elements.prize.value = bingo.prize;
  form.elements.prizeImageUrl.value = bingo.prizeImageUrl ?? '';
  form.elements.cardCount.value = bingo.cardCount === null ? '' : String(bingo.cardCount);
  form.elements.drawMode.value = bingo.drawMode;
  form.elements.winRule.value = bingo.winRule;
}
