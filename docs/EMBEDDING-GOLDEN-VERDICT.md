# Showing the live Golden Verdict site in the portfolio

The Work section and the Golden Verdict case study can show the **real, running site** in a frame, the same way they
already show the CHRIST Virtual Tour. Today they show real captures, **"Try it live"** (the real site in a window of its
own) and a "Visit live site ↗" link instead, because Golden Verdict tells browsers never to frame it.

**Nothing in this portfolio needs to change.** It already checks the site's headers every five minutes
(`/api/status`, `lib/status/frame.ts`). The moment the site allows framing, "Launch live site ▶" appears by itself.
Golden Verdict's origins are already in this site's CSP `frame-src` (`lib/security/embeds.ts`), so no deploy is needed
here.

## Why it is blocked today

The live site's response headers (checked on 12 December 2026 with the `curl` below; the Golden Verdict repository is
not changed from here) say no other site may frame it, twice:

- `X-Frame-Options: DENY` (from `next.config.js`, on every route);
- `Content-Security-Policy: … frame-ancestors 'none' …` (the middleware's per-request CSP).

**Both** must change. Either one alone still makes every browser refuse the frame.

## The change, on the Golden Verdict site only

> **This is a client's production site. Make this change only with the client's permission.**

1. **Middleware CSP:** replace `frame-ancestors 'none'` with a list of who may frame the site:

   ```
   frame-ancestors 'self' https://vishalbg.vercel.app
   ```

   Add a custom domain here too if the portfolio ever gets one.

2. **`next.config.js`:** remove the `X-Frame-Options: DENY` entry from `securityHeaders`.
   - Modern browsers ignore `X-Frame-Options` when `frame-ancestors` is present.
   - Some older ones only read `X-Frame-Options`, and with `DENY` left in place they would still refuse.
   - `X-Frame-Options` cannot name another site, so `frame-ancestors` is the only way to allow exactly one.

Everyone else is still refused, so the site keeps its clickjacking protection.

## Until then: "Try it live"

The Work scene and the case study have a **Try it live** button. It opens the real site, from the visitor's own browser,
in a window of its own (`lib/work/try-live.ts`):

- a 420 × 860 window (or 1280 × 800 with the **Phone · Desktop** toggle), centred on the portfolio's window;
- one named window (`gv-live`), so a second click reuses it; `noopener`, so the site cannot reach back;
- on a touch screen, where a window cannot be sized, a plain new tab.

No proxy, no mirror and no header stripping: this is the site as its owner serves it.

## What happens on the portfolio after the change

- Within five minutes, `/api/status` reports `embeddable: true` for Golden Verdict, and "Try it live" goes away.
- **Work scene, desktop:** the real site loads in the frame by itself while its scene is active (as the Virtual Tour
  does), under a clear shield with the chip "This is the real site — scroll, click, explore". The wheel keeps
  scrolling the page; a click on the shield hands the site over, and Esc or moving the pointer away gives the page
  back. Leaving the scene removes the frame. Not under Save-Data, and not on phones (they keep "Launch live site").
- **Case study:** **Launch live site ▶**; on click, the site loads in a sandboxed frame:
  - `allow-scripts allow-same-origin allow-forms allow-popups`;
  - no referrer;
  - full-screen toggle and "Open in new tab ↗".
- Nothing is requested from Golden Verdict until its scene is active on a desktop, or the visitor clicks.
- If the site is down, the portfolio goes back to captures with an "offline right now" note. It never shows a broken
  frame.

## Checking it

```bash
curl -sI https://www.goldenverdict.com/ | grep -iE "x-frame-options|content-security-policy"
```

Today it prints `frame-ancestors 'none'` and `x-frame-options: DENY`. After the change the CSP line should contain
`frame-ancestors 'self' https://vishalbg.vercel.app`, and there should be no `X-Frame-Options` line. Then look for `"embeddable":true` in `https://vishalbg.vercel.app/api/status` (it can take up to
five minutes).
