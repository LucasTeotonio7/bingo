/**
 * Utilitários de DOM. As telas são <template>s do index.html; os dados entram sempre
 * por textContent ou atributos, nunca por innerHTML, para que nomes digitados pelo
 * usuário não sejam interpretados como HTML.
 */

/**
 * Clona o elemento raiz de um <template> da página.
 * @param {string} templateId
 * @returns {HTMLElement}
 */
export function cloneTemplate(templateId) {
  const template = document.getElementById(templateId);
  if (!(template instanceof HTMLTemplateElement)) {
    throw new Error(`Template não encontrado: #${templateId}.`);
  }
  const root = template.content.firstElementChild;
  if (!root) {
    throw new Error(`Template vazio: #${templateId}.`);
  }
  return /** @type {HTMLElement} */ (root.cloneNode(true));
}

/**
 * Reúne os elementos marcados com data-ref="nome" em um objeto { nome: elemento }.
 * @param {ParentNode} root
 * @returns {Record<string, HTMLElement>}
 */
export function collectRefs(root) {
  const refs = {};
  for (const element of root.querySelectorAll('[data-ref]')) {
    refs[element.dataset.ref] = element;
  }
  return refs;
}

/**
 * Cria um elemento com classe, texto e atributos opcionais.
 * @param {string} tagName
 * @param {{ className?: string, text?: string, attributes?: Record<string, string> }} [options]
 * @returns {HTMLElement}
 */
export function createElement(tagName, { className, text, attributes = {} } = {}) {
  const element = document.createElement(tagName);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  for (const [name, value] of Object.entries(attributes)) {
    element.setAttribute(name, value);
  }
  return element;
}

/**
 * Reinicia uma animação CSS associada a uma classe (útil quando o mesmo efeito se repete).
 * @param {HTMLElement} element
 * @param {string} className
 */
export function replayAnimation(element, className) {
  element.classList.remove(className);
  void element.offsetWidth; // força o reflow para o navegador perceber a remoção da classe
  element.classList.add(className);
}

/**
 * Mostra ou limpa as mensagens de erro de um formulário. Cada campo tem um elemento
 * [data-error-for="nome"]; o controle correspondente recebe aria-invalid.
 * @param {HTMLFormElement} form
 * @param {Record<string, string>} errors
 * @returns {HTMLElement | null} o primeiro controle com erro, para receber o foco
 */
export function showFieldErrors(form, errors) {
  let firstInvalid = null;
  for (const message of form.querySelectorAll('[data-error-for]')) {
    const fieldName = message.dataset.errorFor;
    const error = errors[fieldName] ?? '';
    message.textContent = error;
    for (const control of form.querySelectorAll(`[name="${fieldName}"]`)) {
      setInvalid(control, error !== '');
      if (error && !firstInvalid) firstInvalid = control;
    }
  }
  return firstInvalid;
}

/**
 * Marca um controle como inválido para tecnologias assistivas e para o CSS.
 * (aria-invalid vazio equivale a "false", por isso o valor explícito.)
 * @param {Element} control
 * @param {boolean} invalid
 */
export function setInvalid(control, invalid) {
  if (invalid) {
    control.setAttribute('aria-invalid', 'true');
  } else {
    control.removeAttribute('aria-invalid');
  }
}
