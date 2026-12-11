/**
 * Blank keys for any server e2e runs against: they override anything in .env.local, so AI, email, Telegram, GitHub
 * and Redis run in their offline modes and no test can send real email or call a paid API. Used by Playwright's own
 * server (playwright.config.ts) and by `pnpm start:e2e` (scripts/start-e2e.mts) for runs with E2E_BASE_URL.
 */
export const HERMETIC_ENV = {
  GEMINI_API_KEY: "",
  GROQ_API_KEY: "",
  TELEGRAM_BOT_TOKEN: "",
  TELEGRAM_CHAT_ID: "",
  TELEGRAM_WEBHOOK_SECRET: "",
  LIVE_CHAT_SIGNING_SECRET: "",
  CRON_SECRET: "",
  RESEND_API_KEY: "",
  GITHUB_TOKEN: "",
  UPSTASH_REDIS_REST_URL: "",
  UPSTASH_REDIS_REST_TOKEN: "",
} as const;
