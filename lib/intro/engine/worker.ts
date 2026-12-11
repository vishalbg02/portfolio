/**
 * The intro engine's worker (public/intro/engine-worker.js): draws the beats on an OffscreenCanvas, off the main
 * thread, so the animation stays smooth while React hydrates the page underneath.
 */
import { cancelFrame, createRun, nextFrame, type Scene, type Target } from "./run";

type Msg =
  | { type: "init"; canvas: OffscreenCanvas; scene: Scene }
  | { type: "resize"; w: number; h: number; dpr: number; target: Target }
  | { type: "seek"; ms: number }
  | { type: "stop" };

const post = (m: unknown) => (self as unknown as Worker).postMessage(m);
let run: ReturnType<typeof createRun> | null = null;
let frame = 0;
let seeking = false;

self.onmessage = (e: MessageEvent<Msg>) => {
  const m = e.data;
  if (m.type === "init") {
    const ctx = m.canvas.getContext("2d", { alpha: true });
    if (!ctx) return post({ type: "error" });
    run = createRun(m.canvas, ctx, m.scene, () => performance.timeOrigin + performance.now());
    let first = true;
    const loop = () => {
      if (!run || seeking) return;
      const t = run.tick();
      if (first) {
        first = false;
        post({ type: "drawn" });
      }
      if (t < run.beats.end) frame = nextFrame(loop) as number;
    };
    loop();
  } else if (m.type === "resize") run?.resize(m.w, m.h, m.dpr, m.target);
  else if (m.type === "seek") {
    seeking = true;
    cancelFrame(frame);
    run?.seek(m.ms);
    post({ type: "seeked", ms: m.ms });
  } else if (m.type === "stop") {
    cancelFrame(frame);
    run = null;
    self.close();
  }
};
