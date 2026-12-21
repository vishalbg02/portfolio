/**
 * Privacy-friendly custom events (Vercel Analytics, no cookies, no PII).
 * `@vercel/analytics` is imported lazily so it never weighs on the initial bundle.
 * Events are no-ops until the <Analytics /> component is mounted (Phase 8).
 */
export type AnalyticsEvent =
  | "resume_download"
  | "recruiter_mode_on"
  | "copy_email"
  | "copy_phone"
  | "omnibar_open"
  | "grid_question"
  | "grid_tool_used"
  | "grid_mode"
  | "grid_confirm"
  | "grid_voice"
  | "resume_tailored"
  | "live_chat_start"
  | "live_chat_message"
  | "jd_match_run"
  | "fit_report_pdf"
  | "project_live_click"
  | "contact_submit"
  | "easter_egg_found"
  | "rail_jump"
  | "scene_view"
  | "media_fullscreen"
  | "hero_terminal_command"
  | "dock_tap"
  | "milestone_open"
  | "demo_launch"
  | "demo_step"
  | "project_ask"
  | "proof_jump"
  | "stack_skill_select"
  | "city_3d_on"
  | "secret_found"
  | "tour_start"
  | "tour_complete"
  | "company_link_open"
  | "sound_on"
  | "intro_played"
  | "intro_skipped"
  | "intro_completed"
  | "intro_replay"
  | "cursor_style"
  | "try_live"
  | "intro_greeting_click"
  | "portrait_reveal"
  | "path_choice"
  | "arcade_open"
  | "game_start"
  | "game_over"
  | "score_share"
  | "score_submit"
  | "contact_open"
  | "book_call"
  | "share_link";

export function track(event: AnalyticsEvent, props?: Record<string, string | number | boolean>) {
  if (typeof window === "undefined") return;
  void import("@vercel/analytics").then((m) => m.track(event, props)).catch(() => {});
}
