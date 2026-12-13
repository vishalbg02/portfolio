export const ROUND_MS = 30_000;
export const TIER_MS = 10_000;

export const LINES: readonly (readonly string[])[] = [
  [
    "git status",
    "git add .",
    "git pull --rebase",
    "npm run dev",
    "pnpm build",
    "flutter run",
    "flutter pub get",
    "firebase deploy",
    "firebase login",
    "next build",
    "mvn spring-boot:run",
    "git push origin main",
    "git log --oneline",
    "mysql -u root -p",
  ],
  [
    'git commit -m "fix: null check on login"',
    'git commit -m "feat: add search to the dashboard"',
    "git checkout -b feature/payments",
    'git commit -m "chore: bump next to 16"',
    "git rebase -i HEAD~3",
    'git commit -m "test: cover the order service"',
    "git merge --no-ff release/1.2",
    'git commit -m "perf: cache the user query"',
    "git stash pop",
    "firebase deploy --only hosting",
    "flutter build apk --release",
    "./mvnw clean package -DskipTests",
  ],
  [
    '@GetMapping("/api/users/{id}")',
    "SELECT name, email FROM users WHERE active = 1;",
    "export default function Page() { return null; }",
    "await signInWithEmailAndPassword(auth, email, pw);",
    "Navigator.push(context, MaterialPageRoute(builder: build));",
    "@RestController public class OrderController {}",
    "useEffect(() => { load(); }, []);",
    "ALTER TABLE orders ADD COLUMN paid BOOLEAN;",
    "setState(() => count++);",
    'db.collection("users").doc(uid).get();',
    "return ResponseEntity.ok(service.findAll());",
    "SELECT COUNT(*) FROM orders GROUP BY status;",
    'const res = await fetch("/api/orders");',
    "@Autowired private UserRepository users;",
  ],
];

export type TypingState = {
  target: string;
  typed: string;
  dirty: boolean;
  correctChars: number;
  keystrokes: number;
  errors: number;
  streak: number;
  bestStreak: number;
  shipped: number;
  elapsed: number;
  used: string[];
  done: boolean;
};

export type Rng = () => number;

export const tierAt = (elapsedMs: number) => Math.min(LINES.length - 1, Math.floor(elapsedMs / TIER_MS));

export function pickLine(elapsedMs: number, used: readonly string[], rng: Rng = Math.random): string {
  const pool = LINES[tierAt(elapsedMs)]!;
  const fresh = pool.filter((l) => !used.includes(l));
  const from = fresh.length > 0 ? fresh : pool;
  return from[Math.min(from.length - 1, Math.floor(rng() * from.length))]!;
}

export function newTyping(rng: Rng = Math.random): TypingState {
  const target = pickLine(0, [], rng);
  return {
    target,
    typed: "",
    dirty: false,
    correctChars: 0,
    keystrokes: 0,
    errors: 0,
    streak: 0,
    bestStreak: 0,
    shipped: 0,
    elapsed: 0,
    used: [target],
    done: false,
  };
}

export function typeChar(s: TypingState, ch: string, rng: Rng = Math.random): TypingState {
  if (s.done || ch.length !== 1) return s;
  const expected = s.target[s.typed.length];
  if (ch !== expected)
    return { ...s, keystrokes: s.keystrokes + 1, errors: s.errors + 1, dirty: true, streak: 0 };
  const typed = s.typed + ch;
  const base = { ...s, typed, keystrokes: s.keystrokes + 1, correctChars: s.correctChars + 1 };
  if (typed.length < s.target.length) return base;
  const streak = s.dirty ? 0 : s.streak + 1;
  const target = pickLine(s.elapsed, s.used, rng);
  return {
    ...base,
    target,
    typed: "",
    dirty: false,
    streak,
    bestStreak: Math.max(s.bestStreak, streak),
    shipped: s.shipped + 1,
    used: [...s.used, target],
  };
}

export function tick(s: TypingState, dtMs: number): TypingState {
  if (s.done) return s;
  const elapsed = Math.min(ROUND_MS, s.elapsed + dtMs);
  return { ...s, elapsed, done: elapsed >= ROUND_MS };
}

export const wpm = (correctChars: number, ms: number) =>
  ms <= 0 ? 0 : Math.round(correctChars / 5 / (ms / 60_000));

export const accuracy = (correct: number, keystrokes: number) =>
  keystrokes === 0 ? 100 : Math.round((correct / keystrokes) * 100);

export const netWpm = (s: Pick<TypingState, "correctChars" | "keystrokes" | "elapsed">) =>
  Math.round((wpm(s.correctChars, Math.max(s.elapsed, 1000)) * accuracy(s.correctChars, s.keystrokes)) / 100);

export const remainingSec = (s: TypingState) => Math.ceil((ROUND_MS - s.elapsed) / 1000);
