// Salvataggio sul telefono.
import { normalizeState } from './logic.js';

const KEY = 'passo-dopo-passo';

export function load() {
  let text = null;
  try {
    text = localStorage.getItem(KEY);
    return normalizeState(text ? JSON.parse(text) : null);
  } catch {
    // dati illeggibili: se ne tiene una copia prima di ripartire dai valori di base
    try { if (text) localStorage.setItem(`${KEY}:rovinato`, text); } catch { /* archivio pieno o bloccato */ }
    return normalizeState(null);
  }
}

export function save(state) {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}
