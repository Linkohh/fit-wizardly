# Header "Holo Ticker" marquee: design and plan

Date: 2026-12-17 · Branch: `preview_b` · Status: **awaiting approval**
Approved sketch: Option C in [`docs/design/neon-marquee-sketches.html`](../../design/neon-marquee-sketches.html)

## 1. Intent

Give the app a small, living brand moment. The empty middle of the header capsule shows an endless, slow ticker that repeats the app name **FitWizard**, with a gentle violet → pink → cyan light sweep. Users learn the name; the app feels alive and premium.

The name is **FitWizard** (matches the page title, manifest, iOS and Android names, README and the existing header wordmark). "Wizardly" stays only in the repo name and bundle ID.

## 2. Goals / non-goals / anti-goals

**Goals**
- One shared component that sizes itself from the space it has, so folded phone, unfolded phone, tablet and desktop all keep the same proportions.
- Colours come from existing theme tokens; works in light and dark mode.
- Self-hosted fonts only (CSP is `font-src 'self'`). Outfit is already self-hosted, so no new font.
- Calm: it must never compete with content or drain battery.

**Non-goals**
- No rename of the app. No new fonts. No changes to the nav, drawer or theme toggle behaviour.
- No marquee in the Wizard intake header (it already shows "Guided setup").

**Anti-goals (would be a failure even if it works)**
- Jank on mid-range Android, or any layout shift in the header.
- Motion when the user asked for reduced motion.
- Text that is clipped awkwardly or unreadable at any width.

## 3. How the header works today (findings)

- `src/components/Header.tsx`: capsule is `logo | (hidden xl:flex nav) | right cluster / hamburger (xl:hidden)`. Below `xl` the centre is **empty**. At `lg`+ a static `FitWizard` gradient wordmark sits next to the logo.
- Capsule styles are the `header-capsule-*` utilities in `src/index.css` (3.5rem tall, max 1200px, Android/iOS safe-area padding already tuned).
- `useMotionPreferences()` already combines the OS setting and the in-app Reduced Motion toggle. Use it.
- Outfit is `--font-sans`; theme tokens `--primary` (violet), `--secondary` (pink), `--accent` (teal) exist for light and dark.

## 4. Approaches considered

| | How | Trade-off |
|---|---|---|
| **1. CSS-only ticker (chosen)** | Two identical text runs, one `translateX(-50%)` keyframe loop, gradient sweep via `background-position` | Smallest, GPU-friendly, no JS per frame, trivially paused |
| 2. Framer Motion loop | `animate` on x | More JS and re-render risk for a pure repeating effect |
| 3. Canvas/SVG text | Draw glow in a canvas | Overkill, worse accessibility and crispness |

Chosen: **1**. Gradient sweep animates `background-position` (not GPU-composited), so it is limited to the text only and paused when off screen. If profiling on a real Android device shows cost, the sweep falls back to a static gradient (ticker motion stays).

## 5. Design

**Component:** `src/components/brand/BrandTicker.tsx` (+ `brand-ticker` CSS in `src/index.css`).
- Props: `text` (default `FitWizard`), `className`. Renders `<div aria-hidden>` marquee plus one `sr-only` "FitWizard" label so screen readers get it once.
- Lane is a CSS container (`container-type: inline-size`); font size, letter-spacing and star size are `clamp()` of `cqw`, so unfolded and desktop are visibly larger than folded, in the same ratio as the sketch (≈5.2cqw, clamped 11–19px).
- Edge fade via `mask-image` so text dissolves into the capsule edges.
- Separator is a small ✦ in `--accent`. Text fill is `--primary` → `--secondary` → `--accent` gradient. Light mode uses the same tokens with a darker stop set and no drop-shadow glow (contrast).
- Direction: right to left (reads like a ticker). One-line flip if wanted.
- Speed is distance-based (constant px/s), so it feels the same on every width. About 28 px/s.

**Header integration (`Header.tsx`):**
- Insert the lane as a `flex-1 min-w-0` child between the brand link and the nav / hamburger, outside the `<Link>` so the brand link keeps its tap target.
- Replace the static `lg:inline` wordmark with the ticker. Logo stays.
- At `xl`+ the nav takes the centre, so the lane gets the leftover space and **hides itself below a 120px container width** (container query) rather than cramming.
- Not rendered on `/wizard*` routes (existing intake-mode branch is untouched).

**Reduced motion / battery:**
- `shouldReduceMotion` → static centred "FitWizard" with the gradient, no movement.
- Pause when the tab/app is hidden (`document.visibilityState`) and while the drawer is open.
- `will-change: transform` only on the track; no `filter` on the moving element (glow is `text-shadow` on the static text layer in dark mode only).

**Other surfaces (phase 2, same component):** `LoadingScreen` fallback and the web/native splash get a larger instance. A slim section divider is **optional and not in this scope** unless asked.

## 6. Implementation steps

1. Add `BrandTicker` + CSS; unit tests (renders label once, static when reduced motion, hides when narrow is CSS so test class/attrs only).
2. Wire into `Header.tsx`; update `Header.mobile-menu-layout.test.tsx` expectations.
3. Reduced-motion and visibility pause hook (`useDocumentVisible`), tested.
4. Apply to `LoadingScreen`.
5. Visual checks at: 360px (folded), 720px (unfolded), 820 and 1024 (tablet), 1280 and 1440 (desktop), light and dark, iOS safe area, Android safe area. Playwright screenshots into `playwright/`.
6. Real-device check on the Android preview build (folded and unfolded) before calling it done.
7. Docs: add a "What's new" entry (`docs/ABOUT_PAGE.md` process), update DESIGN_SYSTEM.md with the ticker tokens.
8. Gates: `npm run lint`, `npm run typecheck`, `npm run test:run`, `npm run build`.

## 7. Risks and calls I made (please check)

- **My call:** ticker moves right to left. **My call:** it replaces the static desktop wordmark rather than sitting beside it, to avoid saying the name twice.
- **My call:** star ✦ separators and teal accent, as in the sketch.
- Risk: desktop `xl` has little spare width; the lane may hide there. Fallback is keeping the static wordmark at `xl`.
- Risk: sweep animation cost on low-end Android; fallback above.
- Open for the builder: exact px/s and clamp bounds, tuned on device.
