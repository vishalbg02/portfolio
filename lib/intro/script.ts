/**
 * The opening sequence's one inline script (docs/INTRO.md). It runs in <head>, before the first paint, decides which
 * intro plays, and sets `html[data-intro]` to:
 *
 *  - "play"  → the full intro (5.6 s, 4.8 s on a phone): the home page, motion allowed, a decent connection, the first
 *              intro of this session, and no full intro in the last 30 days (or a replay);
 *  - "short" → the 1.0 s version: same, but a full one was seen in the last 30 days (or localStorage is blocked, so a
 *              blocked store can never replay 5.6 s on every load);
 *  - "skip"  → anything else: inner pages, a #hash, ?nointro / ?tour / ?c= / ?chat=, reduced motion, Save-Data or 2G,
 *              or an intro already shown this session;
 *  - "done"  → skipped: any click, tap, key, wheel or scroll while it plays (the overlay fades at once);
 *  - "ended" → it finished by itself.
 *
 * While it plays, it injects the intro engine (a small module that draws beats 2–5 on a canvas, lib/intro/engine) and,
 * for a full intro, starts the /api/status request the boot log and the page's badges share (lib/status/store.ts).
 * If the engine has not taken the stage when the CSS fallback ends, the intro ends there; CSS hides the overlay by
 * itself in any case (styles/intro.css), so nothing can ever stay covered.
 *
 * Plain ES5 in a string, run as-is by tests/unit/intro-script.test.ts (in a VM with a fake window), so the tested logic
 * is exactly the shipped logic. Keep it small: it is part of every page's HTML, twice (head and flight data).
 */
export const INTRO_KEY = "intro:v2";
/** When a full intro was last shown (ms since epoch), in localStorage: a full one plays again after 30 days. */
export const SEEN_KEY = "intro:seen";
/** Set by an off-home "Replay intro" (palette, terminal): the next home page plays it again, marked as a replay. */
export const REPLAY_KEY = "intro:replay";
export const SEEN_FOR_MS = 30 * 24 * 3600 * 1000;
/** When each kind ends (ms after the first paint), and when the CSS fallback ends if the engine never arrives. */
export const INTRO_TIMES = {
  full: { wide: 5600, phone: 4800, fallback: { wide: 3400, phone: 3000 } },
  short: { wide: 1000, phone: 1000, fallback: { wide: 600, phone: 600 } },
} as const;
/** Changes with every engine build (next.config.ts), so a cached engine is never stale. */
export const ENGINE_SRC = `/intro/engine.js?v=${process.env.NEXT_PUBLIC_INTRO_V ?? "dev"}`;

const t = INTRO_TIMES;
export const INTRO_SCRIPT = `(function(){var d=document.documentElement,w=window,k="",again=0,ph;try{var l=location,q=l.search,c=navigator.connection||{},ss=w.sessionStorage,seen=0;try{again=ss.getItem("${REPLAY_KEY}");ss.removeItem("${REPLAY_KEY}");seen=ss.getItem("${INTRO_KEY}")}catch(e){}if(l.pathname==="/"&&!l.hash&&!/[?&](nointro|tour|c|chat)(=|&|$)/.test(q)&&!w.matchMedia("(prefers-reduced-motion: reduce)").matches){if(again){k="full";d.setAttribute("data-intro-replay","")}else if(!c.saveData&&!/2g$/.test(c.effectiveType||"")&&!seen){k="short";try{var ls=w.localStorage,n=Date.now();if(!(n-ls.getItem("${SEEN_KEY}")<${SEEN_FOR_MS})){k="full";ls.setItem("${SEEN_KEY}",""+n)}}catch(e){}}if(k)try{ss.setItem("${INTRO_KEY}","1")}catch(e){}}ph=w.matchMedia("(max-width: 767.98px)").matches}catch(e){k=""}d.setAttribute("data-intro",k?k==="full"?"play":"short":"skip");if(!k)return;var t0=Date.now(),f=k==="full",end=f?ph?${t.full.phone}:${t.full.wide}:${t.short.wide},ev=["pointerdown","keydown","wheel","touchmove","scroll"],on=function(){var x=d.getAttribute("data-intro");return x==="play"||x==="short"},off=function(){for(var i=0;i<ev.length;i++)w.removeEventListener(ev[i],skip,true)},fin=function(){if(on())d.setAttribute("data-intro","ended");off()},skip=function(){if(!on())return;w.__intro.skippedAt=Date.now()-t0;d.setAttribute("data-intro","done");off()};w.__intro={t0:t0,kind:k,end:end,skip:skip};for(var i=0;i<ev.length;i++)w.addEventListener(ev[i],skip,{capture:true,passive:true});w.setTimeout(function(){if(!d.hasAttribute("data-intro-fx"))fin()},f?ph?${t.full.fallback.phone}:${t.full.fallback.wide}:${t.short.fallback.wide});w.setTimeout(fin,end);var s=document.createElement("script");s.type="module";s.src="${ENGINE_SRC}";document.head.appendChild(s);if(f&&!again)w.__introStatus=fetch("/api/status").then(function(r){return r.ok?r.json():null},function(){return null})})();`;
