import { load, save } from './store.js';
import { welcome, today, stairs, progress } from './views.js';
import { settings } from './editor.js';
import { $, $$ } from './dom.js';

const SCREENS = { oggi: today, scale: stairs, progressi: progress, impostazioni: settings };

const ctx = {
  state: load(),
  view: { tab: 'oggi', page: null },
  save: () => save(ctx.state),
  replace(state) { ctx.state = state; ctx.save(); ctx.applyTheme(); },
  applyTheme() {
    const theme = ctx.state.profile.theme;
    if (theme === 'auto') delete document.documentElement.dataset.theme;
    else document.documentElement.dataset.theme = theme;
  },
  render() {
    const root = $('#view');
    root.onclick = root.oninput = root.onchange = null;
    const started = ctx.state.profile.onboarded;
    $('#tabs').hidden = !started;
    if (!started) return welcome(ctx, root);
    const features = ctx.state.config.features;
    $('#tabs [data-tab="scale"]').hidden = !features.scale;
    if (ctx.view.tab === 'scale' && !features.scale) ctx.view.tab = 'oggi';
    $$('#tabs button').forEach(b => b.setAttribute('aria-current', b.dataset.tab === ctx.view.tab ? 'page' : 'false'));
    SCREENS[ctx.view.tab](ctx, root);
  },
};

$('#tabs').onclick = e => {
  const button = e.target.closest('[data-tab]');
  if (!button) return;
  Object.assign(ctx.view, { tab: button.dataset.tab, page: null, draft: null });
  ctx.render();
  window.scrollTo(0, 0);
};

// al rientro (magari il giorno dopo) la schermata Oggi si aggiorna
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && $('#player').hidden && ctx.view.tab === 'oggi' && ctx.state.profile.onboarded) ctx.render();
});

ctx.applyTheme();
ctx.render();
navigator.storage?.persist?.().catch(() => {});
if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {});
