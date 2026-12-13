export const VISIT_KEY = "visit:v1";
export const VISIT_SESSION_KEY = "visit:session";
export const VISIT_EVENT = "app:visit";

export type Place = { path: string; title: string };
export type VisitState = { first: number; last: number; count: number; days: number; place: Place | null };
export type Session = { previous: number | null; first: number; returning: boolean; place: Place | null };

const localDay = (ms: number) => {
  const d = new Date(ms);
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
};

const PLACE_PATH = /^\/(work\/[\w-]+|log\/[\w-]+|now|arcade|daily|labs(\/[\w-]+)?|mission|changelog|wall)$/;
export const rememberable = (path: string) => PLACE_PATH.test(path);

export function parseVisit(raw: string | null): VisitState | null {
  if (!raw) return null;
  try {
    const v = JSON.parse(raw) as Partial<VisitState>;
    const num = (x: unknown) => (typeof x === "number" && Number.isFinite(x) && x > 0 ? x : null);
    const first = num(v.first);
    const last = num(v.last);
    if (!first || !last) return null;
    const p = v.place;
    const place =
      p && typeof p.path === "string" && rememberable(p.path) && typeof p.title === "string"
        ? { path: p.path, title: p.title.slice(0, 120) }
        : null;
    return {
      first,
      last,
      count: Math.max(1, Math.floor(num(v.count) ?? 1)),
      days: Math.max(1, Math.floor(num(v.days) ?? 1)),
      place,
    };
  } catch {
    return null;
  }
}

export function beginVisit(state: VisitState | null, now: number): VisitState {
  if (!state) return { first: now, last: now, count: 1, days: 1, place: null };
  const newDay = localDay(state.last) !== localDay(now);
  return { ...state, last: now, count: state.count + 1, days: state.days + (newDay ? 1 : 0) };
}

export const cameBackAnotherDay = (s: VisitState) => s.days > 1;

const local = () => {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
};
const sess = () => {
  try {
    return typeof window === "undefined" ? null : window.sessionStorage;
  } catch {
    return null;
  }
};

export const readVisit = () => parseVisit(local()?.getItem(VISIT_KEY) ?? null);

const write = (s: VisitState) => {
  try {
    local()?.setItem(VISIT_KEY, JSON.stringify(s));
  } catch {
    return;
  }
};

export function startSession(now: number): { session: Session; state: VisitState } {
  const saved = sess()?.getItem(VISIT_SESSION_KEY);
  const before = readVisit();
  if (saved) {
    try {
      const session = JSON.parse(saved) as Session;
      return { session, state: before ?? beginVisit(null, now) };
    } catch {
      sess()?.removeItem(VISIT_SESSION_KEY);
    }
  }
  const state = beginVisit(before, now);
  const session: Session = {
    previous: before?.last ?? null,
    first: state.first,
    returning: before !== null,
    place: before?.place ?? null,
  };
  write(state);
  try {
    sess()?.setItem(VISIT_SESSION_KEY, JSON.stringify(session));
  } catch {
    return { session, state };
  }
  return { session, state };
}

export function readSession(): Session | null {
  const raw = sess()?.getItem(VISIT_SESSION_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as Session;
  } catch {
    return null;
  }
}

export function rememberPlace(place: Place) {
  const s = readVisit();
  if (!s || !rememberable(place.path)) return;
  write({ ...s, place: { path: place.path, title: place.title.slice(0, 120) } });
}

export function forgetVisits() {
  try {
    local()?.removeItem(VISIT_KEY);
    sess()?.removeItem(VISIT_SESSION_KEY);
  } catch {
    return;
  }
}

export function ago(fromMs: number, nowMs: number): string {
  const mins = Math.round((nowMs - fromMs) / 60_000);
  if (mins < 60) return "earlier today";
  const days = Math.floor((nowMs - fromMs) / 86_400_000);
  if (localDay(fromMs) === localDay(nowMs)) return "earlier today";
  if (days <= 1) return "yesterday";
  if (days < 14) return `${days} days ago`;
  if (days < 60) return `${Math.round(days / 7)} weeks ago`;
  return `${Math.round(days / 30)} months ago`;
}
