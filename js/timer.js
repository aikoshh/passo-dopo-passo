// Cronometro basato sull'orologio: resta giusto anche se iOS sospende la pagina.
export function createTimer(now = Date.now) {
  let duration = 0, saved = 0, since = null;
  const elapsed = () => saved + (since === null ? 0 : (now() - since) / 1000);
  return {
    start(seconds) { duration = seconds; saved = 0; since = now(); },
    pause() { if (since !== null) { saved = elapsed(); since = null; } },
    resume() { if (since === null) since = now(); },
    get paused() { return since === null; },
    elapsed,
    remaining: () => Math.max(0, duration - elapsed()),
    done: () => duration - elapsed() <= 0,
  };
}
