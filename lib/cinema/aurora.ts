import { SCENE_EVENT, type SceneColors } from "./scenes";

const VERT = `attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}`;

const FRAG = `precision mediump float;
uniform vec2 r;uniform float t;uniform vec3 a;uniform vec3 b;uniform vec3 k;uniform vec2 m;uniform float day;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float v=0.,s=.5;for(int i=0;i<4;i++){v+=s*n(p);p=p*2.03+vec2(1.7,9.2);s*=.5;}return v;}
void main(){
vec2 uv=gl_FragCoord.xy/r;vec2 q=uv;q.x*=r.x/r.y;
float s=t*.035;
float f1=fbm(q*1.6+vec2(s,-s*.6));
float f2=fbm(q*2.4+vec2(-s*.8,s)+f1*1.4);
float band=smoothstep(.15,.95,f2)*smoothstep(1.15,.2,uv.y+f1*.35);
float glow=exp(-3.5*distance(uv,m));
vec3 c=mix(a,b,smoothstep(.2,.8,f1+uv.x*.35));
vec3 base=mix(vec3(.008,.012,.02),vec3(.95,.93,.89),day);
float amt=mix(.42,.18,day);
vec3 col=base+c*band*amt+c*glow*mix(.12,.06,day)+k*.06*(1.-uv.y);
vec2 g=fract(gl_FragCoord.xy/14.);float px=step(.88,max(g.x,g.y));
col+=c*px*band*.05;
gl_FragColor=vec4(col,1.);}`;

type Opts = { canvas: HTMLCanvasElement; animate: boolean; weak: boolean };

const hex = (v: string): [number, number, number] => {
  const m = /^#?([0-9a-f]{6})$/i.exec(v.trim());
  if (!m) return [0.7, 1, 0.22];
  const n = parseInt(m[1]!, 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
};

export function startAurora({ canvas, animate, weak }: Opts): (() => void) | null {
  const gl = canvas.getContext("webgl", {
    antialias: false,
    depth: false,
    stencil: false,
    alpha: false,
    powerPreference: "low-power",
    preserveDrawingBuffer: false,
  });
  if (!gl) return null;

  const shader = (type: number, src: string) => {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null;
  };
  const vs = shader(gl.VERTEX_SHADER, VERT);
  const fs = shader(gl.FRAGMENT_SHADER, FRAG);
  if (!vs || !fs) return null;
  const prog = gl.createProgram()!;
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
  gl.useProgram(prog);

  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, "p");
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

  const u = (name: string) => gl.getUniformLocation(prog, name);
  const uR = u("r");
  const uT = u("t");
  const uA = u("a");
  const uB = u("b");
  const uK = u("k");
  const uM = u("m");
  const uDay = u("day");

  const scale = weak ? 0.22 : 0.4;
  const fpsGap = 1000 / (weak ? 20 : 30);
  const root = document.documentElement;
  const css = getComputedStyle(root);
  let ca = hex(css.getPropertyValue("--scene-accent") || "#b4ff39");
  let cb = hex(css.getPropertyValue("--scene-accent-2") || "#2ee6ff");
  let ta = ca;
  let tb = cb;
  const tint = hex(css.getPropertyValue("--tod-tint") || "#000000");
  let mx = 0.5;
  let my = 0.7;
  let tmx = mx;
  let tmy = my;
  let raf = 0;
  let last = 0;
  let running = true;
  const t0 = performance.now() - Math.random() * 60000;

  const size = () => {
    const w = Math.max(1, Math.round(innerWidth * scale));
    const h = Math.max(1, Math.round(innerHeight * scale));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
      gl.viewport(0, 0, w, h);
    }
  };

  const mix = (x: [number, number, number], y: [number, number, number], k: number) =>
    [x[0] + (y[0] - x[0]) * k, x[1] + (y[1] - x[1]) * k, x[2] + (y[2] - x[2]) * k] as [
      number,
      number,
      number,
    ];

  const draw = (now: number) => {
    size();
    ca = mix(ca, ta, 0.04);
    cb = mix(cb, tb, 0.04);
    mx += (tmx - mx) * 0.05;
    my += (tmy - my) * 0.05;
    gl.uniform2f(uR, canvas.width, canvas.height);
    gl.uniform1f(uT, (now - t0) / 1000);
    gl.uniform3f(uA, ca[0], ca[1], ca[2]);
    gl.uniform3f(uB, cb[0], cb[1], cb[2]);
    gl.uniform3f(uK, tint[0], tint[1], tint[2]);
    gl.uniform2f(uM, mx, my);
    gl.uniform1f(uDay, root.getAttribute("data-theme") === "day" ? 1 : 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  const loop = (now: number) => {
    raf = requestAnimationFrame(loop);
    if (now - last < fpsGap) return;
    last = now;
    draw(now);
  };

  const onScene = (e: Event) => {
    const c = (e as CustomEvent<SceneColors>).detail;
    ta = hex(c.a);
    tb = hex(c.b);
    if (!animate) {
      ca = ta;
      cb = tb;
      draw(performance.now());
    }
  };
  const onMove = (e: PointerEvent) => {
    tmx = e.clientX / innerWidth;
    tmy = 1 - e.clientY / innerHeight;
  };
  const onVis = () => {
    if (document.hidden) {
      cancelAnimationFrame(raf);
      running = false;
    } else if (animate && !running) {
      running = true;
      raf = requestAnimationFrame(loop);
    }
  };
  const onResize = () => {
    if (!animate) draw(performance.now());
  };

  window.addEventListener(SCENE_EVENT, onScene);
  window.addEventListener("pointermove", onMove, { passive: true });
  window.addEventListener("resize", onResize, { passive: true });
  document.addEventListener("visibilitychange", onVis);
  const onLost = (e: Event) => {
    e.preventDefault();
    cancelAnimationFrame(raf);
    canvas.removeAttribute("data-on");
  };
  canvas.addEventListener("webglcontextlost", onLost);

  draw(performance.now());
  canvas.setAttribute("data-on", "");
  if (animate) raf = requestAnimationFrame(loop);

  return () => {
    cancelAnimationFrame(raf);
    window.removeEventListener(SCENE_EVENT, onScene);
    window.removeEventListener("pointermove", onMove);
    window.removeEventListener("resize", onResize);
    document.removeEventListener("visibilitychange", onVis);
    canvas.removeEventListener("webglcontextlost", onLost);
    canvas.removeAttribute("data-on");
    gl.getExtension("WEBGL_lose_context")?.loseContext();
  };
}
