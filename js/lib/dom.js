// Small DOM helpers shared by every view.

export const $ = (selector, root = document) => root.querySelector(selector);
export const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));

const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, (ch) => ESCAPES[ch]);
}

export function icon(name, cls = '') {
  return `<i data-lucide="${name}"${cls ? ` class="${cls}"` : ''} aria-hidden="true"></i>`;
}

const TOPIC_ICON_RULES = [
  [['space', 'planet', 'astronomy', 'cosmos', 'solar'], 'rocket'],
  [['biology', 'nervous', 'cell', 'human', 'anatomy', 'life'], 'dna'],
  [['physics', 'quantum', 'motion', 'force', 'energy'], 'atom'],
  [['chemistry', 'science', 'lab', 'element', 'food'], 'flask-conical'],
  [['history', 'rome', 'ancient', 'war', 'independence', 'freedom'], 'landmark'],
  [['geography', 'world', 'capital', 'earth', 'map', 'green', 'environment'], 'globe'],
  [['technology', 'computer', 'code', 'python', 'ai', 'digital', 'employability'], 'cpu'],
  [['math', 'algebra', 'geometry', 'number', 'calculus'], 'calculator'],
  [['literature', 'book', 'grammar', 'english', 'reading', 'writing'], 'book-open'],
  [['communication', 'speech', 'language'], 'message-circle'],
  [['art', 'design', 'paint', 'culture'], 'palette'],
  [['music', 'song', 'instrument', 'piano'], 'music'],
  [['sport', 'cricket', 'football', 'olympic', 'game'], 'trophy']
];

export function topicIcon(topic = '', title = '') {
  const haystack = `${topic} ${title}`.toLowerCase();
  const match = TOPIC_ICON_RULES.find(([keys]) => keys.some((k) => haystack.includes(k)));
  return match ? match[1] : 'target';
}

export function refreshIcons(root) {
  if (window.lucide && typeof window.lucide.createIcons === 'function') {
    window.lucide.createIcons(root ? { nameAttr: 'data-lucide', root } : undefined);
  }
}

export function el(html) {
  const tpl = document.createElement('template');
  tpl.innerHTML = html.trim();
  return tpl.content.firstElementChild;
}

export function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

let toastTimer;
export function toast(message, kind = 'info') {
  document.querySelector('.toast')?.remove();
  const role = kind === 'error' ? 'alert' : 'status';
  const node = el(`<div class="toast ${kind === 'error' ? 'error' : ''}" role="${role}">${esc(message)}</div>`);
  document.body.appendChild(node);
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => node.remove(), 3600);
}

// Opens a modal and returns { root, close }. Click on the backdrop or Escape closes it, restoring focus.
export function openModal(innerHtml, { onClose } = {}) {
  const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  const root = el(`<div class="modal" role="dialog" aria-modal="true">${innerHtml}</div>`);
  const close = () => {
    document.removeEventListener('keydown', onKey);
    root.remove();
    if (previousFocus && document.body.contains(previousFocus)) previousFocus.focus();
    if (onClose) onClose();
  };
  const onKey = (event) => { if (event.key === 'Escape') close(); };
  root.addEventListener('mousedown', (event) => { if (event.target === root) close(); });
  document.addEventListener('keydown', onKey);
  document.body.appendChild(root);
  root.querySelectorAll('[data-close]').forEach((btn) => btn.addEventListener('click', close));
  refreshIcons(root);
  const focusTarget = root.querySelector('input:not([type="hidden"]), select, textarea, button');
  if (focusTarget) focusTarget.focus();
  return { root, close };
}
