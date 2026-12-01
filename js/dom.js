// Piccoli aiuti per il DOM.
import { esc } from './logic.js';

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

// Un solo ascoltatore per contenitore: i pulsanti dichiarano data-action.
export function actions(root, map) {
  root.onclick = event => {
    const el = event.target.closest('[data-action]');
    if (el && root.contains(el) && map[el.dataset.action]) map[el.dataset.action](el, event);
  };
}

let toastTimer;
export function toast(text) {
  const el = $('#toast');
  el.textContent = text;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2800);
}

// Finestra di scelta con pulsanti grandi. Restituisce il valore scelto, o null.
export function choose(title, text, options) {
  return new Promise(resolve => {
    const dialog = document.createElement('dialog');
    dialog.className = 'sheet';
    dialog.innerHTML = `<h2>${esc(title)}</h2>${text ? `<p>${esc(text)}</p>` : ''}
      <div class="stack">${options.map((o, i) => `<button class="btn ${o.kind || 'secondary'}" data-i="${i}">${esc(o.label)}</button>`).join('')}</div>`;
    const finish = value => { dialog.close(); dialog.remove(); resolve(value); };
    dialog.addEventListener('click', e => {
      const b = e.target.closest('[data-i]');
      if (b) finish(options[Number(b.dataset.i)].value);
    });
    dialog.addEventListener('cancel', e => { e.preventDefault(); finish(null); });
    document.body.append(dialog);
    dialog.showModal();
  });
}

export const confirmAction = (title, text, yes, kind = 'primary') =>
  choose(title, text, [{ label: yes, value: true, kind }, { label: 'Annulla', value: false, kind: 'quiet' }]);

export function download(filename, text, type) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = Object.assign(document.createElement('a'), { href: url, download: filename });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export function confetti(host) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const colors = ['#d6336c', '#ffc145', '#0f7c74', '#7048e8'];
  const layer = document.createElement('div');
  layer.className = 'confetti';
  layer.setAttribute('aria-hidden', 'true');
  for (let i = 0; i < 70; i++) {
    const piece = document.createElement('i');
    piece.style.cssText = `left:${Math.random() * 100}%;background:${colors[i % colors.length]};animation-delay:${Math.random() * 0.8}s;animation-duration:${2.2 + Math.random() * 1.8}s`;
    layer.append(piece);
  }
  host.append(layer);
  setTimeout(() => layer.remove(), 5000);
}
