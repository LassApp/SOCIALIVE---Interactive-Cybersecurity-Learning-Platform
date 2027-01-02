/**
 * Orologio unico delle animazioni: il tempo si ferma in pausa e riparte
 * dallo stesso punto (timer, fotogrammi, animazioni e transizioni CSS).
 */
let pausedAt = null;
let offset = 0;
let seq = 0;
const frames = new Map();
const held = new Map();
const timers = new Set();
let frozen = [];

export const isPaused = () => pausedAt !== null;
export const now = () => (pausedAt ?? performance.now()) - offset;

export function frame(callback) {
  const id = ++seq;
  const run = () => {
    frames.set(id, requestAnimationFrame(() => {
      frames.delete(id);
      if (isPaused()) held.set(id, run);
      else callback(now());
    }));
  };
  run();
  return id;
}

export function cancelFrame(id) {
  cancelAnimationFrame(frames.get(id));
  frames.delete(id);
  held.delete(id);
}

function arm(timer) {
  timer.startedAt = performance.now();
  timer.handle = setTimeout(() => {
    timers.delete(timer);
    timer.callback();
  }, timer.left);
}

export function timeout(callback, ms) {
  const timer = { callback, left: ms };
  timers.add(timer);
  if (!isPaused()) arm(timer);
  return timer;
}

export function clearTimer(timer) {
  clearTimeout(timer?.handle);
  timers.delete(timer);
}

export function pause() {
  if (isPaused()) return;
  pausedAt = performance.now();
  timers.forEach((t) => {
    clearTimeout(t.handle);
    t.left = Math.max(0, t.left - (pausedAt - t.startedAt));
  });
  frozen = document.getAnimations().filter((a) => a.playState === "running" && !a.effect?.target?.closest("button"));
  frozen.forEach((a) => a.pause());
}

export function resume() {
  if (!isPaused()) return;
  offset += performance.now() - pausedAt;
  pausedAt = null;
  timers.forEach(arm);
  frozen.forEach((a) => a.play());
  frozen = [];
  const pending = [...held];
  held.clear();
  pending.forEach(([, run]) => run());
}
