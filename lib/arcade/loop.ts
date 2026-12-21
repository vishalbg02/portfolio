export const STEP_MS = 1000 / 60;
export const MAX_FRAME_MS = 250;

export function drain(acc: number, frameMs: number, stepMs = STEP_MS, maxSteps = 8) {
  let left = acc + Math.min(MAX_FRAME_MS, Math.max(0, frameMs));
  let steps = 0;
  while (left >= stepMs && steps < maxSteps) {
    left -= stepMs;
    steps++;
  }
  if (steps === maxSteps) left = 0;
  return { steps, acc: left };
}

export type LoopHandlers = { step: (dtMs: number) => void; render: (alpha: number) => void };

export function startLoop(handlers: () => LoopHandlers, stepMs = STEP_MS) {
  let raf = 0;
  let last = performance.now();
  let acc = 0;
  const frame = (now: number) => {
    const h = handlers();
    const r = drain(acc, now - last, stepMs);
    last = now;
    acc = r.acc;
    for (let i = 0; i < r.steps; i++) h.step(stepMs);
    h.render(acc / stepMs);
    raf = requestAnimationFrame(frame);
  };
  raf = requestAnimationFrame((now) => {
    last = now;
    frame(now);
  });
  return () => cancelAnimationFrame(raf);
}
