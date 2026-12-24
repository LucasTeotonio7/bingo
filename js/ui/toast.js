/** Avisos temporários no canto da tela. Ficam fora da área das telas e sobrevivem à navegação. */

const TOAST_DURATION_MS = 4500;
const EXIT_ANIMATION_MS = 300;
const ICONS = Object.freeze({ success: '✓', error: '✕', info: 'i' });

/**
 * @param {string} message
 * @param {'success' | 'error' | 'info'} [type]
 */
export function showToast(message, type = 'info') {
  const region = document.getElementById('toast-region');
  if (!region) {
    throw new Error('Área de avisos (#toast-region) não encontrada.');
  }

  const toast = document.createElement('div');
  toast.className = `toast toast--${type}`;
  if (type === 'error') toast.setAttribute('role', 'alert');

  const icon = document.createElement('span');
  icon.className = 'toast__icon';
  icon.setAttribute('aria-hidden', 'true');
  icon.textContent = ICONS[type];

  const text = document.createElement('p');
  text.className = 'toast__text';
  text.textContent = message;

  toast.append(icon, text);
  region.append(toast);

  setTimeout(() => {
    toast.classList.add('is-leaving');
    setTimeout(() => toast.remove(), EXIT_ANIMATION_MS);
  }, TOAST_DURATION_MS);
}
