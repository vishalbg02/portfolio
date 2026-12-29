import {
  MediaManifestSchema,
  type MediaAsset,
  type MediaClip,
  type MediaStill,
} from "@/lib/content/media-schema";
import type { ProjectSlug } from "@/lib/content/profile-schema";

/**
 * The real product captures the Work section shows. `pnpm media` (scripts/capture-media.mts) creates the
 * files in public/media/<slug>/; this list is what it captures, and the alt text every image and clip needs.
 * Alt text describes only what is visible in the capture: no claims, no numbers that are not on screen.
 *
 * Golden Verdict is a client's production site, so every source below is a PUBLIC page (robots.txt allows
 * them). Nothing behind a login is ever captured. LanSymphony has no public UI: its scene is the protocol
 * diagram drawn in code, so it has no entries here.
 */
const GV = "https://www.goldenverdict.com";
const VT = "https://virtual-tour-opal.vercel.app";
export const APP_WEFT = "https://vishalbg02.github.io/AppWeft";
const PLAY = "https://play.google.com/store/apps/details?id=com.talnio.talnio";

const browser = (
  slug: ProjectSlug,
  id: string,
  source: string,
  alt: string,
  extra: Partial<MediaStill> = {},
): MediaStill => ({
  id,
  slug,
  kind: "still",
  frame: "browser",
  width: 960,
  height: 600,
  alt,
  source,
  ...extra,
});

const mobile = (slug: ProjectSlug, id: string, source: string, alt: string): MediaStill => ({
  id,
  slug,
  kind: "still",
  frame: "phone",
  width: 390,
  height: 844,
  alt,
  source,
});

/** Talnio's own Play Store screenshots, cropped to the app screen (1× = 262 × 569 css px). */
const talnio = (id: string, alt: string): MediaStill => ({
  id,
  slug: "talnio",
  kind: "still",
  frame: "phone",
  width: 262,
  height: 569,
  alt,
  source: PLAY,
});

const clip = (slug: ProjectSlug, id: string, source: string, alt: string): MediaClip => ({
  id,
  slug,
  kind: "clip",
  frame: "browser",
  width: 960,
  height: 600,
  alt,
  source,
});

export const FIRE_REPO = "https://github.com/vishalbg02/global-fire-harmonization";
export const FIRE_SHOTS: Record<string, string> = {
  "gf-indonesia-desktop": "indonesia-2015-09.jpg",
  "gf-australia-desktop": "australia-2019-12.jpg",
  "gf-tour-desktop": "first-visit-tour.jpg",
  "gf-indonesia-mobile": "phone-indonesia.jpg",
};
const fireSource = (id: string) => `${FIRE_REPO}/blob/main/docs/figures/screenshots/${FIRE_SHOTS[id]}`;

const assets: MediaAsset[] = [
  // ── App Weft (its public demo pages: sample data, no sign-in) ──
  browser(
    "app-weft",
    "aw-dashboard-desktop",
    `${APP_WEFT}/sample.html`,
    "App Weft’s sample dashboard: a “Start a handoff” panel with Ask an agent, Image batch and Research buttons, four recent image files (a fox, a crab, a pear and a boat) and a list of recent jobs.",
  ),
  browser(
    "app-weft",
    "aw-bug-desktop",
    `${APP_WEFT}/`,
    "App Weft’s “Can you spot the extra $5?” demo: a Paper Club checkout with a $50 cart charged $55, the code cart > 50, and the note “2/3 pass · $50 is overcharged”.",
  ),
  browser(
    "app-weft",
    "aw-fix-desktop",
    `${APP_WEFT}/`,
    "The same Paper Club checkout after Apply fix: the $50 cart has free delivery, the code reads cart >= 50, and the note says “3/3 pass · All carts match the offer”.",
  ),
  browser(
    "app-weft",
    "aw-thread-desktop",
    `${APP_WEFT}/sample.html`,
    "A finished job in App Weft’s sample dashboard, “Review the new icons for the homepage”: Claude’s reply about the fox and crab images, with Continue thread and Ask ChatGPT Desktop buttons.",
  ),
  mobile(
    "app-weft",
    "aw-dashboard-mobile",
    `${APP_WEFT}/sample.html`,
    "App Weft’s sample dashboard on a phone: the “Start a handoff” panel and four recent image files.",
  ),
  // ── Golden Verdict (public pages only) ──
  browser(
    "golden-verdict",
    "gv-home-desktop",
    `${GV}/`,
    "Golden Verdict home page with the headline “One platform for all your legal & tax compliance”, Get Started and Explore Services buttons, and portraits labelled Chartered Accountant, Company Secretary, Advocate and Tax Consultant.",
  ),
  browser(
    "golden-verdict",
    "gv-steps-desktop",
    `${GV}/`,
    "Golden Verdict’s “From browse to completion — four simple steps” section, showing the first step, Browse Services, and a note that every service shows a fixed price upfront.",
  ),
  browser(
    "golden-verdict",
    "gv-service-desktop",
    `${GV}/gst-registration`,
    "Golden Verdict’s GST Registration page: the headline “You Handle The Business. We Handle The Tax Codes.”, a Get a Free Quote button and a photo of wooden blocks spelling GST.",
  ),
  mobile(
    "golden-verdict",
    "gv-home-mobile",
    `${GV}/`,
    "Golden Verdict’s home page on a phone: the headline “One platform for all your legal & tax compliance” with Get Started and Explore Services buttons.",
  ),
  mobile(
    "golden-verdict",
    "gv-service-mobile",
    `${GV}/gst-registration`,
    "Golden Verdict’s GST Registration page on a phone, with a Get a Free Quote button and a bar at the bottom offering a free consultation.",
  ),
  clip(
    "golden-verdict",
    "gv-scroll",
    `${GV}/`,
    "Screen recording of Golden Verdict’s public home page: it starts on the headline “One platform for all your legal & tax compliance”, then scrolls through the how-it-works steps to the free tools section.",
  ),

  // ── CHRIST University Virtual Tour (the app's own pages; the 360° tour itself is third-party) ──
  browser(
    "virtual-tour",
    "vt-landing-desktop",
    `${VT}/`,
    "CHRIST University VR Experience landing page: a card with the CHRIST logo and four links, Enter VR Tour, Meet The Team, About The Project and Credits, over a blurred campus photo.",
  ),
  browser(
    "virtual-tour",
    "vt-about-desktop",
    `${VT}/about`,
    "The About The Project page of the CHRIST University VR Experience, with a Project Overview paragraph and an Objectives heading over a blurred campus photo.",
  ),
  browser(
    "virtual-tour",
    "vt-team-desktop",
    `${VT}/meet_the_team`,
    "The Meet The Team page of the CHRIST University VR Experience, with portrait cards including Dr. Suresh K, Dr. Ashok Immanuel V, Vishal B G and Alex KH.",
  ),
  mobile(
    "virtual-tour",
    "vt-landing-mobile",
    `${VT}/`,
    "CHRIST University VR Experience landing page on a phone: the CHRIST logo and the four links Enter VR Tour, Meet The Team, About The Project and Credits.",
  ),
  clip(
    "virtual-tour",
    "vt-browse",
    `${VT}/`,
    "Screen recording of the CHRIST University VR Experience site: hovering Enter VR Tour, then opening Meet The Team and About The Project, going back each time.",
  ),

  // ── Talnio (the app's Google Play listing, in listing order) ──
  talnio(
    "tn-login",
    "Talnio sign-in screen: “Welcome to Talnio”, email and password fields and a Sign In button.",
  ),
  talnio(
    "tn-dashboard",
    "Talnio employee dashboard with a welcome banner and quick actions: Team Chat, Check In/Out, My Tasks and Daily Report.",
  ),
  talnio(
    "tn-tasks",
    "Talnio My Tasks screen: a list of tasks with their status, start and due dates, and a slide-to-start control.",
  ),
  talnio(
    "tn-attendance",
    "Talnio attendance screen: “Ready to Check In?”, a location status showing the distance from the office, and Check In and Check Out buttons.",
  ),
  talnio(
    "tn-report",
    "Talnio daily report screen: a text box to write the day’s report, a Submit Report button and a list of previous reports.",
  ),
  talnio(
    "tn-manager",
    "Talnio manager dashboard with quick actions: Team Chat, Check In/Out, Add Employee, Manage Team, Assign Tasks and Attendance Reports.",
  ),
  talnio(
    "tn-leave",
    "Talnio leave approvals screen: leave requests listed with their type and dates, each with Approve and Reject buttons.",
  ),
  browser(
    "global-fire-harmonization",
    "gf-indonesia-desktop",
    fireSource("gf-indonesia-desktop"),
    "Global Fire Harmonization on a globe showing Indonesia in September 2015, marked Above normal at 265% of normal and more than 99% likely, with the interval bar, a monthly chart and a 2002–2026 timeline.",
    { width: 900, height: 563 },
  ),
  browser(
    "global-fire-harmonization",
    "gf-australia-desktop",
    fireSource("gf-australia-desktop"),
    "Australia in December 2019 on the globe, marked Above normal at 328% of normal, with the answer panel beside the map and the timeline below it.",
    { width: 900, height: 563 },
  ),
  browser(
    "global-fire-harmonization",
    "gf-tour-desktop",
    fireSource("gf-tour-desktop"),
    "First visit: a guided tour bubble saying “Pick a place” over the area search, the globe showing Africa and Europe, and a Start here panel with three example questions.",
    { width: 900, height: 563 },
  ),
  mobile(
    "global-fire-harmonization",
    "gf-indonesia-mobile",
    fireSource("gf-indonesia-mobile"),
    "The app on a phone: icon buttons over the map, the timeline, and the answer for Indonesia in a bottom sheet.",
  ),
];

export const media: MediaAsset[] = MediaManifestSchema.parse(assets);

export const mediaFor = (slug: ProjectSlug) => media.filter((m) => m.slug === slug);
export const mediaById = (id: string) => media.find((m) => m.id === id);
