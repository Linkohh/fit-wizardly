# Liquid Glass Vertical Navigation Rail — Staged Implementation Plan

> **Worker Live-Checklist Protocol:**  
> This document (`docs/LIQUID_GLASS_IMPLEMENTATION_PLAN.md`) is the single source of truth for implementing FitWizard's Liquid Glass vertical navigation rail.  
> **As you work:** Every time you finish a sub-task or pass a Stage Exit Gate, **immediately edit this file to mark `- [ ]` → `- [x]`** in both the **Master Progress Checklist** below and the corresponding **Stage Checklist**. Do not advance to the next stage until every checkbox and Exit Gate in the current stage is `[x]`.

---

## Master Progress Checklist (Live Status)

- [x] **Stage 1 — Branch Alignment & Baseline Verification** (`feature/liquid-glass-vertical-navigation-bar` fast-forwarded onto `adapt_app_foldables` + baseline rail tests green)
- [x] **Stage 2 — Pure Gesture Physics & Variable-Slot Geometry Engine** (`src/components/ui/liquidGlassNavModel.ts` + unit tests green)
- [x] **Stage 3 — Crystal-Clear SVG Meniscus Lens & CSS Material System** (`src/components/ui/LiquidGlassLensFilter.tsx` + `src/index.css` crystal-clear water-drop rules + build green)
- [x] **Stage 4 — 120Hz Interactive `LiquidGlassNav.tsx` Upgrade & Component Tests** (`MotionValue` GPU pipeline + Capacitor haptics + commit-on-release + unit tests green)
- [ ] **Stage 5 — Real-Browser Foldable E2E Verification & Production Build Gate** (`playwright/foldable-layout.spec.ts` + `typecheck` + `lint` + `test:run` + `build` all green)
- [ ] **Final Optical & UX Sign-Off** (Crystal-clear zero-grime glass, 120Hz slide fluidity, selection haptics, and pull-away cancel verified)

---

## Companion Reference Files in This Repo

- Handoff context: `docs/LIQUID_GLASS_NAV_RAIL_HANDOFF.md`
- Dimensional & shader schematics: `docs/design/liquid-glass-nav-rail/SCHEMATICS.md`
- Verified Android prototype reference: `docs/design/liquid-glass-nav-rail/android/NavRailModel.kt`, `docs/design/liquid-glass-nav-rail/android/LiquidGlassNavRail.kt`, `docs/design/liquid-glass-nav-rail/android/NavRailGestureTest.kt`
- Verified iOS 26+ SwiftUI prototype reference: `docs/design/liquid-glass-nav-rail/ios/LiquidGlassNavRailView.swift`, `docs/design/liquid-glass-nav-rail/ios/LiquidGlassTheme.swift`

---

## Goal Description

Upgrade FitWizard's floating vertical navigation rail (`Home`, `Create`, `Plan`, `Exercises`, `History`, `Analytics`, `Nutrition`, plus optional Coach items) on unfolded Android foldables, large Android screens, and iPhone Duo's side strip so it delivers **native iPhone Liquid Glass quality and 120Hz fluidity**:
- **Tap OR Zero-Delay Press-Hold-and-Slide:** Touching anywhere on the rail immediately awakens a crystal-clear optical Liquid Glass droplet lens under the user's finger and glides both the active magenta-violet squircle and the edge gradient indicator pill smoothly along the rail.
- **Crystal-Clear Water-Drop Optics (Never Grimy, Cloudy, or Grey):** Mimics Apple's iOS 26 `.glassEffect(.clear.interactive())` rather than muddy frosted web glass — **zero interior blur (`0px`) and zero milky/grey fill** across the lens core so icons and labels underneath remain razor-sharp, magnified, and luminous in both Dark Mode and Light Mode, framed by a curved Snell's-law meniscus refraction lip, a `1.25px` Fresnel specular rim, a motion-reactive top-left glint arc, and a subtle magenta-violet transmitted caustic glow.
- **120Hz ProMotion Fluidity:** Continuous pointer frames drive Framer Motion `MotionValue` / `useSpring` GPU transforms (`translate3d` / `scale3d`) directly without per-pixel React re-renders.
- **Tactile Commit-on-Release UX:** Subtle `@capacitor/haptics` selection ticks fire as the finger crosses each icon slot; releasing commits navigation once via React Router, while dragging `>56px` horizontally off-rail or receiving `pointercancel` springs back cleanly without navigating.

---

## Locked Architectural Decisions & Invariants

1. **Implementation Track (Track A — Cross-Platform React + SVG Meniscus Lens):** Built directly into `src/components/ui/LiquidGlassNav.tsx` with modular TypeScript physics and an inline SVG `<feDisplacementMap>` meniscus lens filter. Works identically across Android foldables (real GPU pixel refraction in Chromium WebView), iPhone Duo side strip (crystal-clear specular magnification on WKWebView), Light & Dark themes, all 4 locales (`en`, `es`, `de`, `pt`), Coach Mode items, and Vitest/Playwright without AGP 9 / Kotlin / Compose build churn.
2. **Route Commit Timing:** Live visual glide + haptic ticks while sliding; **navigate only on `pointerup`**, and revert to the current route on `pointercancel` or horizontal pull-away (`>56px` outside rail bounds).
3. **Existing Contract Invariants (Must Not Regress):**
   - Preserve exact `LiquidGlassNavProps` signature consumed by `src/components/foldable/AdaptiveNavigationShell.tsx`.
   - Keep `<nav data-nav-rail={placement}>` with classes `aetheric-rail`, `liquid-glass`, `liquid-glass-pill`, optional `aetheric-rail--strip` / `aetheric-rail--trailing`, and direct child `.liquid-specular-rim`.
   - Keep semantic `<Link>` elements with `className="aetheric-rail__item liquid-press"`, `aria-current="page"` tied to the committed route, `title={strip ? text : undefined}`, `<span role="separator">` between sections, and **no extra text nodes inside `<Link>`** (existing test asserts `link.textContent === 'Create'`).

> [!IMPORTANT]
> **Anti-Grime Optical Rule (Mandatory):**
> Never put `backdrop-filter: blur(...)` or a flat translucent white/grey background (`rgba(255,255,255,0.15+)`) across the interior of `.aetheric-rail__droplet`. Over dark violet (`#0c0c1f`) or crisp white icons, interior blur and flat white alpha create a chalky, cloudy smudge. Keep the inner `74%` core **100% transparent (`0px` blur)** with heightened clarity (`saturate(140%) contrast(105%) brightness(104%)`), confining refraction and specular light strictly to the outer curved meniscus rim and top-left highlight arc.

---

## System Architecture & Execution Flow

```mermaid
flowchart LR
    S1["Stage 1\nBranch Fast-Forward\n& Baseline Check"] --> S2["Stage 2\nPure Physics & Slot\nGeometry Engine"]
    S2 --> S3["Stage 3\nCrystal-Clear SVG Lens\n& CSS Material Tokens"]
    S3 --> S4["Stage 4\n120Hz MotionValue\nLiquidGlassNav & Unit Tests"]
    S4 --> S5["Stage 5\nFoldable Playwright E2E\n& Full Build Gate"]
```

```mermaid
flowchart TD
    subgraph Rail["LiquidGlassNav.tsx (.aetheric-rail, overflow: visible)"]
        RIM[".liquid-specular-rim (Outer Capsule Rim)"]
        SVG["LiquidGlassLensFilter (0x0 SVG, 256x256 G2 Squircle Meniscus Map)"]
        subgraph List[".aetheric-rail__list (Pointer Capture, touch-action: none)"]
            SQ[".aetheric-rail__gliding-squircle (GPU translate3d + stretch)"]
            IND[".aetheric-rail__indicator (GPU translate3d + scaleY)"]
            LINKS["7+ <Link> Items (GPU proximity icon scale 1.0..1.08x)"]
        end
        subgraph Droplet[".aetheric-rail__droplet (Sibling z-index: 5, pointer-events: none)"]
            OPTIC[".aetheric-rail__droplet-optic (0px blur + SVG meniscus refraction)"]
            SPEC[".aetheric-rail__droplet-rim (1.25px Fresnel ring + live glint arc)"]
        end
    end

    SVG -.->|"backdrop-filter: url(#...)"| OPTIC
```

---

## Stage 1: Branch Alignment & Baseline Verification

**Objective:** Move `feature/liquid-glass-vertical-navigation-bar` from `preview_b` (`03dfe053`) onto `adapt_app_foldables` (`8af7d21b`), where the foldable navigation rail lives, without touching untracked files in `docs/`.

### Stage 1 Live Checklist
> Execution note (2027-01-01): run in an isolated worktree on branch `linc/liquid-glass-implementation-0c1b8a`, fast-forwarded to `8af7d21b`. The main checkout's `feature/liquid-glass-vertical-navigation-bar` and its `Package.resolved` change were left untouched (1.1–1.3 satisfied by the equivalent worktree branch).

- [x] **1.1** Confirm current branch is `feature/liquid-glass-vertical-navigation-bar` via `git status -sb`.
- [x] **1.2** Restore the 1-line branch-switch diff on `Package.resolved`:
  ```bash
  git checkout -- ios/App/App.xcodeproj/project.xcworkspace/xcshareddata/swiftpm/Package.resolved
  ```
- [x] **1.3** Fast-forward `feature/liquid-glass-vertical-navigation-bar` onto `adapt_app_foldables`:
  ```bash
  git merge --ff-only adapt_app_foldables
  ```
- [x] **1.4** Verify `HEAD` matches `adapt_app_foldables` (`8af7d21b`) and untracked docs (`docs/LIQUID_GLASS_IMPLEMENTATION_PLAN.md`, `docs/LIQUID_GLASS_NAV_RAIL_HANDOFF.md`, and `docs/design/liquid-glass-nav-rail/`) remain intact.
- [x] **1.5 (Stage 1 Exit Gate)** Run baseline foldable & glass surface unit tests and confirm 100% pass:
  ```bash
  npx vitest run src/components/foldable/__tests__/foldable-components.test.tsx src/components/ui/LiquidGlassSurface.test.tsx
  ```

---

## Stage 2: Pure Gesture Physics & Variable-Slot Geometry Engine

**Objective:** Implement a zero-DOM, immutable TypeScript port of `docs/design/liquid-glass-nav-rail/android/NavRailModel.kt` that handles both uniform 7-icon layouts and real DOM variable-pitch slots (section dividers, multi-line `de`/`es`/`pt` labels, and `strip` mode).

### Stage 2 Live Checklist
- [x] **2.1** Create `[NEW] src/components/ui/liquidGlassNavModel.ts` with `NavRailSlotMetrics` (`createUniformNavRailMetrics`, `createMeasuredNavRailMetrics`, `nearestIndexAt`, `clampedFingerY`, piece-wise linear `fractionalIndexAt`, and `interpolateCenterY`).
- [x] **2.2** Implement velocity smoothing & surface-tension droplet deformation in `liquidGlassNavModel.ts`:
  - Smoothed vertical velocity: $v_t = 0.45\,v_{t-1} + 0.55\,\Delta y$
  - Area-conserving stretch: $s_y = 1 + 0.28 \cdot \min(1, |v_t| / 38)$, $s_x = 1 / \sqrt{s_y}$ (returns `{ scaleX: 1, scaleY: 1 }` when `reduceMotion` is `true`, non-finite, or $|v_t| < 0.6$)
  - Clamped horizontal follow nudge: $\Delta x = \operatorname{clamp}((x - \tfrac{1}{2}W) \cdot 0.22, -0.25\,T, +0.25\,T)$
  - Off-rail horizontal cancel detector: `isOutsideRailCancelBounds(fingerXPx, railWidthPx, 56)`
  - Icon proximity helper: $p_k = \max(0, 1 - |i_{\text{animated}} - k|)$
- [x] **2.3** Implement immutable gesture state machine transitions in `liquidGlassNavModel.ts`:
  - `startNavRailGesture(state, xPx, yPx)`
  - `moveNavRailGesture(state, xPx, yPx)` (returning `{ nextState, slotChanged }`, reverting preview when `isOutsideRailCancelBounds` is true, and recovering cleanly on re-entry)
  - `endNavRailGesture(state)` (returning `{ nextState, committedIndex, didSlide }`, with `committedIndex: null` when cancelled)
  - `cancelNavRailGesture(state)`
- [x] **2.4** Create `[NEW] src/components/ui/__tests__/liquidGlassNavModel.test.ts` covering all 4 benchmark cases from `NavRailGestureTest.kt` (exact 7-slot centers, slide across slots & commit on release, `2.5` midpoint fractional index, velocity stretch `scaleY > 1.05 && scaleX < 1.0`), plus variable-gap Coach divider interpolation, `56px` off-rail cancel + re-entry recovery, `pointercancel` revert, and `reduceMotion` identity stretch.
- [x] **2.5 (Stage 2 Exit Gate)** Run physics model unit tests and confirm 100% pass:
  ```bash
  npx vitest run src/components/ui/__tests__/liquidGlassNavModel.test.ts
  ```

---

## Stage 3: Crystal-Clear SVG Meniscus Lens & CSS Material System

**Objective:** Build the optical SVG `<feDisplacementMap>` meniscus lens filter and `.aetheric-rail` CSS layers so the Liquid Glass droplet looks like crystal-clear curved water glass on both Light and Dark themes (zero murky haze).

### Critical SVG & CSS Specifications

> [!WARNING]
> **SVG `backdrop-filter` Precision Rules:**
> 1. Set `colorInterpolationFilters="sRGB"` on `<filter>`. Without it, SVG defaults to `linearRGB`, converting neutral byte `128` (`0.502`) to `0.216` and shifting the entire refracted image diagonally off-center.
> 2. Set `filterUnits="objectBoundingBox"` and `primitiveUnits="objectBoundingBox"` on `<filter>`, with `<feImage x="0" y="0" width="1" height="1" preserveAspectRatio="none" />` and `<feDisplacementMap scale="0.22" xChannelSelector="R" yChannelSelector="G" />`. In `objectBoundingBox` primitive units, `<feImage>` always spans 100% of `.aetheric-rail__droplet` even though the host `<svg>` is `0×0`, and `scale="0.22"` bends pixels cleanly by `~8px` at the meniscus rim.

#### `[NEW] src/components/ui/LiquidGlassLensFilter.tsx`
- Memoize a `256×256` G2-squircle SDF meniscus normal-map data URI (`getMeniscusMapDataUri()`) once per session via offscreen `<canvas>` (with a static SVG `<radialGradient>` data-URI fallback when `getContext('2d')` is unavailable in JSDOM):
  - Map $(x, y) \in [0, 255]^2 \to (u, v) \in [-1, 1]^2$; compute rounded-box SDF $d(u, v)$ with corner radius $r = 0.84$.
  - Outside ($d > 0$): exact neutral `(128, 128, 128, 255)`.
  - Inside ($d \le 0$): rim parameter $t = \operatorname{clamp}(1 + d / 0.36, 0, 1)$, smooth $C^2$ meniscus bend $m(t) = 3t^3 - 2t^4$ + gentle `0.10` central magnification ramp so icons/labels in the core plateau remain razor-sharp and ~`1.06×` magnified; encode inward normal into `R` and `G`.
- Render `<svg aria-hidden="true" width="0" height="0" className="aetheric-rail__svg-defs">` containing the `<filter id={filterId} ...>`.

#### `[MODIFY] src/index.css` (`.aetheric-rail*` section)
```css
/* 1. Unclip .aetheric-rail so the swollen Liquid Glass droplet & caustic glow are never chopped at 72px/60px */
.aetheric-rail {
  overflow: visible;
}

.aetheric-rail__list {
  position: relative;
  border-radius: inherit;
  touch-action: none;
  user-select: none;
  -webkit-user-select: none;
}

/* 2. Gliding Active Magenta-Violet Squircle & Edge Indicator Pill */
.aetheric-rail__gliding-squircle {
  position: absolute;
  top: 0;
  left: 50%;
  translate: -50% 0;
  z-index: 0;
  width: 1.88rem;
  height: 1.88rem;
  border-radius: 10px;
  pointer-events: none;
  will-change: transform;
  background: linear-gradient(135deg, #f37ee0 0%, #e057ee 52%, #cc38f7 100%);
  border: 1px solid rgb(255 255 255 / 0.68);
  box-shadow: 0 8px 18px -4px rgb(204 56 247 / 0.42);
}

.dark .aetheric-rail__gliding-squircle {
  background: linear-gradient(135deg, rgb(255 131 211 / 0.94) 0%, rgb(224 87 238 / 0.92) 50%, rgb(189 0 255 / 0.9) 100%);
  border-color: rgb(255 255 255 / 0.42);
  box-shadow:
    0 0 14px rgb(255 131 211 / 0.28),
    0 6px 20px -4px rgb(189 0 255 / 0.36);
}

/* Prevent double-stacked active background when gliding squircle owns the active fill */
.aetheric-rail[data-gliding-ready='true'] .aetheric-drawer__nav-icon.is-active {
  background: transparent;
  border-color: transparent;
  box-shadow: none;
}

/* 3. Crystal-Clear Optical Liquid Glass Droplet (0px blur, 0% core grey film) */
.aetheric-rail__droplet {
  position: absolute;
  top: 0;
  left: 50%;
  z-index: 5;
  width: 4.35rem;
  height: 3.85rem;
  border-radius: 1.62rem;
  pointer-events: none;
  will-change: transform, opacity;
  box-shadow:
    0 12px 26px -8px rgb(10 5 24 / 0.34),
    0 6px 18px -4px rgb(224 87 238 / 0.26);
}

.aetheric-rail--strip .aetheric-rail__droplet {
  width: 3.65rem;
  height: 3.25rem;
  border-radius: 1.38rem;
}

.aetheric-rail__droplet-optic {
  position: absolute;
  inset: 0;
  border-radius: inherit;
  background: radial-gradient(
    100% 100% at 50% 50%,
    rgb(255 255 255 / 0) 0% 73%,
    rgb(255 255 255 / 0.12) 92%,
    rgb(243 126 224 / 0.18) 100%
  );
  -webkit-backdrop-filter: saturate(142%) contrast(105%) brightness(105%);
  backdrop-filter: saturate(142%) contrast(105%) brightness(105%);
}

.dark .aetheric-rail__droplet-optic {
  background: radial-gradient(
    100% 100% at 50% 50%,
    rgb(255 255 255 / 0) 0% 75%,
    rgb(255 255 255 / 0.09) 93%,
    rgb(241 124 223 / 0.2) 100%
  );
}

@supports (backdrop-filter: url(#a)) {
  .aetheric-rail__droplet-optic {
    backdrop-filter: var(--droplet-lens-filter) saturate(138%) contrast(105%) brightness(104%);
  }
}

.aetheric-rail__droplet-rim {
  position: absolute;
  inset: 0;
  border-radius: inherit;
  box-shadow:
    inset 0 1.25px 1px rgb(255 255 255 / 0.92),
    inset 0 -1px 1.5px rgb(213 175 248 / 0.62);
}

.aetheric-rail__droplet-rim::before {
  content: '';
  position: absolute;
  inset: 0;
  border-radius: inherit;
  padding: 1.25px;
  background: linear-gradient(
    135deg,
    rgb(255 255 255 / 0.96) 0%,
    rgb(243 126 224 / 0.5) 48%,
    rgb(213 175 248 / 0.88) 100%
  );
  -webkit-mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0);
  -webkit-mask-composite: xor;
  mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0);
  mask-composite: exclude;
}

.aetheric-rail__droplet-glint {
  position: absolute;
  top: 7%;
  left: 11%;
  width: 44%;
  height: 22%;
  border-radius: 999px;
  background: radial-gradient(
    ellipse at 35% 35%,
    rgb(255 255 255 / 0.62) 0%,
    rgb(255 255 255 / 0.14) 55%,
    rgb(255 255 255 / 0) 100%
  );
  transform: rotate(-14deg);
  pointer-events: none;
}
```

### Stage 3 Live Checklist
- [x] **3.1** Create `[NEW] src/components/ui/LiquidGlassLensFilter.tsx` implementing the `256×256` G2-squircle SDF meniscus normal map + JSDOM fallback + `objectBoundingBox` `sRGB` `<feDisplacementMap>`.
- [x] **3.2** Update `.aetheric-rail` (`overflow: visible`) and `.aetheric-rail__list` (`border-radius: inherit; touch-action: none; user-select: none`) in `src/index.css`.
- [x] **3.3** Add `.aetheric-rail__gliding-squircle`, updated `.aetheric-rail__indicator` (including `.aetheric-rail--trailing` right-edge mirroring and `#8e54f2 → #f1458e` gradient), and `.aetheric-rail.is-sliding` hover-suppression rules in `src/index.css`.
- [x] **3.4** Add `.aetheric-rail__droplet`, `.aetheric-rail__droplet-optic` (`0px` blur, transparent core), `.aetheric-rail__droplet-rim` (`1.25px` masked Fresnel specular ring), and `.aetheric-rail__droplet-glint` in `src/index.css`.
- [x] **3.5** Add `@media (prefers-reduced-transparency: reduce)`, `@media (prefers-contrast: more)`, `html.reduce-transparency`, `@media (forced-colors: active)`, and `@media (prefers-reduced-motion: reduce)` guards in `src/index.css`.
- [x] **3.6 (Stage 3 Exit Gate)** Verify TypeScript compilation and Vite CSS/production bundle build cleanly:
  ```bash
  npm run typecheck && npm run build
  ```

---

## Stage 4: 120Hz Interactive `LiquidGlassNav.tsx` Upgrade & Component Tests

**Objective:** Wire the 120Hz Framer Motion `MotionValue` spring pipeline, pointer capture, coalesced events, Capacitor selection haptics, and commit-on-release navigation into `src/components/ui/LiquidGlassNav.tsx`, backed by comprehensive unit tests.

### Implementation Specifications for `[MODIFY] src/components/ui/LiquidGlassNav.tsx`

1. **120Hz `MotionValue` Pipeline (Zero Per-Pixel React Re-Renders):**
   - Maintain synchronous refs `gestureRef` and `metricsRef` inside pointer handlers.
   - Continuous GPU `MotionValue`s + springs:
     - `fractionalIndexMV` → `smoothFractionalIndex` (`stiffness: 520, damping: 36, mass: 0.55`)
     - `fingerYMV` → `smoothFingerY` (`stiffness: 680, damping: 38, mass: 0.42`)
     - `nudgeXMV` → `smoothNudgeX` (`stiffness: 460, damping: 32, mass: 0.5`)
     - `stretchScaleXMV` → `smoothScaleX` & `stretchScaleYMV` → `smoothScaleY` (`stiffness: 420, damping: 26, mass: 0.5`)
     - `dropletOpacityMV` → `smoothDropletOpacity` (`0` idle, `1` sliding inside bounds, `0.35` in off-rail cancel zone)
     - `dropletPopScaleMV` → `smoothDropletPopScale` (`0.88` idle → `1.08` active press/slide, `1.0` if `shouldReduceMotion`)
   - Memoized `<NavRailIconTile>` sub-component computing GPU `scale = useTransform(smoothFractionalIndex, (idx) => shouldReduceMotion ? 1 : 1 + 0.08 * computeSlotProximity(idx, index))`.
   - Discrete React state updates **only** on `isSliding`, `previewIndex` (for `data-slide-active="true"`), and `isCancelledPreview`.

2. **Live DOM Measurement & Pointer Lifecycle:**
   - Measure item & icon centers in `useLayoutEffect` + `ResizeObserver` and refresh on `onPointerDown` (accounting for `listEl.scrollTop`, falling back automatically to uniform metrics in JSDOM).
   - `onPointerDown`: primary button check → `setPointerCapture` → jump `fingerYMV` to touched `Y` → start gesture → fire `useHaptics().selection()` if pressing a non-current item (`hapticsEnabled && pointerType !== 'mouse'`).
   - `onPointerMove`: read `getCoalescedEvents?.() ?? [event.nativeEvent]` → update `MotionValue`s (`.jump` when `shouldReduceMotion`) → auto-scroll overflowing short-viewport lists near `28px` top/bottom edges → fire `selection()` on every `slotChanged`.
   - `onPointerUp`: release capture → `endNavRailGesture` → arm `suppressNextClickRef` (`80ms` / next `click`) so captured gestures never double-navigate or trigger the origin `<Link>` → if `committedIndex !== null`, navigate via `useNavigate()` to `items[committedIndex].path` (and `emit('navigation')` if `didSlide`); if `null` (cancelled), spring back to `activePath` without navigating.
   - `onPointerCancel` / `onLostPointerCapture`: revert cleanly to `activePath` without navigating.
   - Preserve native `<Link>` keyboard (`Tab`/`Enter`), screen-reader, and `fireEvent.click` behavior when `suppressNextClickRef.current === false`.

### Stage 4 Live Checklist
- [x] **4.1** Wire `useNavigate`, `useMotionPreferences`, `useHaptics`, `useInteractionFeedback`, `useId`, and `<LiquidGlassLensFilter>` in `src/components/ui/LiquidGlassNav.tsx`.
- [x] **4.2** Implement `measureRailSlots()` (`useLayoutEffect` + `ResizeObserver` + `onPointerDown` refresh with uniform fallback) and set `data-gliding-ready="true"`.
- [x] **4.3** Implement the 120Hz `MotionValue` / `useSpring` / `useTransform` layers (`.aetheric-rail__gliding-squircle`, `.aetheric-rail__indicator`, `<NavRailIconTile>`, and `[data-testid="liquid-glass-droplet"]`).
- [x] **4.4** Implement `onPointerDown`, `onPointerMove` (with coalesced events + edge auto-scroll + Capacitor selection haptics), `onPointerUp` (commit-on-release + synthetic click suppression), and `onPointerCancel` / `onLostPointerCapture`.
- [x] **4.5** Verify all existing DOM contracts remain intact (`data-nav-rail`, `aetheric-rail--strip`, `aetheric-rail--trailing`, `.liquid-specular-rim`, `<span role="separator">`, `aria-current="page"`, and exact `link.textContent`).
- [x] **4.6** Create `[NEW] src/components/ui/__tests__/LiquidGlassNav.test.tsx` testing:
  1. Tap navigation (`pointerDown` + `pointerUp` + synthetic `click` dedupe)
  2. Continuous 7-slot slide (`Home` → `Nutrition`) keeping route at `/` mid-slide, firing `selection()` per crossed slot, and committing `/nutrition` on `pointerUp`
  3. Off-rail horizontal pull-away cancel (`> railWidth + 56px`) keeping route unchanged
  4. `pointerCancel` revert
  5. Haptics muted when `settings.haptics === false` or `pointerType === 'mouse'`
  6. Keyboard `<Link>` click, `strip` mode, `trailing` placement, Coach divider, and `shouldReduceMotion`
- [x] **4.7 (Stage 4 Exit Gate)** Run all rail & foldable unit tests and confirm 100% pass:
  ```bash
  npx vitest run src/components/ui/__tests__/liquidGlassNavModel.test.ts src/components/ui/__tests__/LiquidGlassNav.test.tsx src/components/foldable/__tests__/foldable-components.test.tsx src/components/ui/LiquidGlassSurface.test.tsx
  ```

---

## Stage 5: Real-Browser Foldable E2E Verification & Production Build Gate

**Objective:** Prove the Liquid Glass tap-and-slide gesture, crystal-clear droplet optics (zero interior blur / zero grey background), and non-scrolling touch capture in real Chromium & WebKit browsers via Playwright, then pass all repository quality gates.

### Stage 5 Live Checklist
- [x] **5.1** Edit `[MODIFY] playwright/foldable-layout.spec.ts` to add `test.describe('unfolded navigation rail — Liquid Glass tap and slide', ...)` using viewport `{ width: 960, height: 720 }` and `page.addInitScript` with two `480px` vertical viewport segments (`uprightFold === true`, mounting `[data-nav-rail="leading"]` on non-focused routes `/`, `/plan`, `/exercises`, `/history`, `/analytics`, `/nutrition`).
- [x] **5.2** Implement E2E Test 1 (**Press-hold-and-slide `/plan` → `/nutrition`**):
  - Assert `[data-testid="liquid-glass-droplet"]` is visible during drag and tracks pointer `Y`.
  - Assert `.aetheric-rail__droplet-optic` computed `backdrop-filter` / `-webkit-backdrop-filter` contains **no `blur(`** and `background-color` is `rgba(0, 0, 0, 0)` (enforcing crystal-clear non-grimy optics in real browsers).
  - Assert `window.scrollY === 0` throughout vertical drag (`touch-action: none`).
  - Assert URL stays `/plan` while pointer is held, and commits to `/nutrition` on `pointerup`.
- [x] **5.3** Implement E2E Test 2 (**Horizontal pull-away cancel**):
  - Press on `Nutrition`, slide vertically to `Exercises`, drag horizontally to `clientX = 200` (`> railRight + 56px`), release → assert URL remains `/nutrition` and `Nutrition` retains `aria-current="page"`.
- [x] **5.4 (Stage 5 Exit Gate — Automated Quality Suite)** Run every required check and confirm 0 errors:
  ```bash
  npm run typecheck
  npm run lint
  npm run test:run
  npx playwright test playwright/foldable-layout.spec.ts
  npm run build
  ```
- [ ] **5.5 (Manual Emulator / Simulator Polish Check)**
  - Unfolded Android foldable (`npm run build && npx cap sync android && npm run android:run`): verify crystal-clear water-drop refraction, Dark & Light theme vibrancy, velocity stretch, and haptic ticks.
  - iPhone Duo simulator (`npx cap sync ios && npm run ios:dev`): verify unfolded rail and `aetheric-rail--strip` side pill tap + slide fluidity.

---

## Execution Notes (2027-01-01)

**Gates on the finished code:** `typecheck`, `lint` (0 errors), `test:run` (289 files, 2281 tests), `build`, and `playwright/foldable-layout.spec.ts` in Chromium and WebKit (28 passed, 4 Chromium-only skips). WebKit ran on the installed 2359 build, not the one this Playwright version pins; Firefox skips the file by design.

**Seen on devices:** iPhone Duo simulator (side strip: slide, commit, pull-away cancel, clear glass) and Pixel Fold emulator (refraction, light and dark, closed / half-open / open).

**Still open (needs a physical device):** haptic ticks, velocity stretch and 120Hz feel. That keeps 5.5 and Final Sign-Off unchecked.

**Changes from the spec, made after looking at real rendering:**
- Lens bend reduced (rim 0.26, bend 0.22, magnification 0.05): at spec strength the labels smeared.
- Droplet is 5rem x 4rem and sits slightly below the icon so the label fits inside it.
- The glint is an unfilled arc; the filled ellipse read as a grey smudge.
- Opacity is animated on the droplet's layers, not its wrapper, which would blind the backdrop filter.
- A resting finger settles the tile on the previewed slot.
- Hover styles apply only to real pointers.


### Follow-up: wide header links (same day, requested after Stage 5)

The desktop header's links (1280px and up) now behave like the rail on its side. Shared code: `useGlideSelection.ts` (gesture and motion) and `LiquidDroplet.tsx`; new `header/HeaderNavLinks.tsx`. The droplet's layer classes are now `.liquid-droplet__optic/rim/glint`. The header pill is a deeper magenta than the rail's tile so white text stays readable.

### Security audit before the pull request (2027-01-01)

- No security issues in the rail or header changes.
- Fixed in passing: `featureFlags.ts` read `import.meta.env` with a computed key, which made Vite write every `VITE_` value on the build machine into the app. `src/test/clientEnv.test.ts` now guards against it.
- Fixed from review: strip edge marker 10px low, long-press link menu ending a slide, rail scrolling on a tap near its edge, old slot lit while a lazy page loads, late click after a press, and a crash if the menu shrank mid-press.
