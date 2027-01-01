# AI Handoff: Liquid Glass Vertical Navigation Bar (`fit-wizardly`)

> **How to use this document:** Give this file to the next AI session along with the user's screenshot of FitWizard (showing the floating vertical navigation rail on the left edge of the unfolded foldable screen). Everything below captures the user's exact goal, motive, what was already prototyped and verified, current Git branch state, and the concrete implementation plan.

---

## 1. User Goal & Motive

- **End Goal:** Upgrade FitWizard's floating vertical navigation bar (the 7-item frosted capsule rail shown on the left/right side of unfolded Android foldables and iPhone Duo's side strip: **Home, Create, Plan, Exercises, History, Analytics, Nutrition**) so that it supports **both tapping AND press-hold-and-sliding your finger vertically along the bar** with a **live optical Liquid Glass droplet/lens animation**.
- **Motive:** The user initially cloned a SwiftUI dialer keypad mockup (`dialer-keypad-mockup`) purely to study and prototype its **press-hold-and-slide Liquid Glass interaction**—they are **not** building a phone dialer. They wanted to see the Liquid Glass slide mechanic working on **their own 7-icon vertical navigation bar** on Android (using `Kyant0/AndroidLiquidGlass`) and iOS (using Apple's iOS 26+ SwiftUI Liquid Glass APIs), validate the feel on real emulators/simulators, and then bring that exact feature into **FitWizard (`fit-wizardly`)**.
- **What the user's accompanying screenshot shows:**
  - FitWizard running in dark mode on an unfolded Android foldable, with the floating translucent vertical capsule navigation rail docked on the left side (`Home`, `Create`, `Plan`, `Exercises`, `History`, `Analytics`, `Nutrition`).
  - The user also has a light-mode frosted-white version of the same 7-icon rail (with `#F37EE0 → #E057EE → #CC38F7` active magenta-violet squircle, `#8E54F2 → #F1458E` left-gutter vertical gradient indicator pill, and `#D5AFF8` violet bottom rim).
  - The Liquid Glass tap-and-slide effect should preserve FitWizard's existing visual identity across light/dark themes and leading/trailing/strip placements.

---

## 2. What Has Already Been Done (Verified Prototypes & References)

All prototyping was done in the sibling sandbox repo `../dialer-keypad-mockup`:

### A. Android Prototype (`Kyant0/AndroidLiquidGlass`) — Built, Unit-Tested & Verified Live on Emulator
- **Location:** `../dialer-keypad-mockup/android/`
- **Libraries used:**
  - `io.github.kyant0:backdrop:2.0.2` ([Kyant0/AndroidLiquidGlass](https://github.com/Kyant0/AndroidLiquidGlass))
  - `io.github.kyant0:shapes:1.2.1` (G2-continuous `RoundedRectangle` & `Capsule`)
  - Requires AGP `9.2.1`, Kotlin `2.4.21`, Gradle `9.7.1`, `compileSdk 37.2` (`minSdk 26`; AGSL `lens` activates on API 33+, `blur` on API 31+).
- **Reusable files created:**
  - `android/app/src/main/java/com/linkohh/dialerkeypad/rail/NavRailModel.kt` — Pure geometry, continuous fractional slot index, velocity smoothing, area-conserving vertical droplet stretch, and gesture state machine.
  - `android/app/src/main/java/com/linkohh/dialerkeypad/rail/NavRailIcons.kt` — Custom rounded-stroke vector icons for all 7 FitWizard sections.
  - `android/app/src/main/java/com/linkohh/dialerkeypad/rail/LiquidGlassNavRail.kt` — Drop-in `@Composable fun LiquidGlassNavRail(...)` implementing the 3-layer optical refraction pipeline (`sceneBackdrop` → `railCompositeBackdrop` → floating `SlidingLiquidDroplet` with `lens(..., chromaticAberration = true, depthEffect = true)`).
  - `android/app/src/main/java/com/linkohh/dialerkeypad/rail/LiquidGlassRailShowcaseScreen.kt` — Showcase + Docked Left Rail interactive test harness.
  - `android/app/src/test/java/com/linkohh/dialerkeypad/rail/NavRailGestureTest.kt` — JUnit tests covering 7-slot centers, slide tracking, fractional interpolation, and velocity stretch (all passing).
- **Verified live:** Built debug APK (`./gradlew testDebugUnitTest assembleDebug`), installed and tested live on Android emulator `Medium_Phone_API_37.0`.

### B. iOS / SwiftUI Prototype (Native iOS 26+ Liquid Glass) — Built, Unit-Tested & Verified Live on iPhone Duo Simulator
- **Location:** `../dialer-keypad-mockup/Sources/DialerKeypad/`
- **Files created:**
  - `LiquidGlassTheme.swift` — Palette tokens + `GlassEffectContainer` / `.glassEffect(_:in:)` / `.glassEffectID(_:in:)` bridge (with automatic `.ultraThinMaterial` fallback on iOS 17–25).
  - `LiquidGlassNavRailView.swift` — Matching 7-icon vertical Liquid Glass bar (`LiquidGlassVerticalRail` + `LiquidGlassRailShowcaseView`) with native `.glassEffect(.clear.tint(...).interactive())` sliding droplet.
  - `DialerKeypadDemo.swiftpm/` — Runnable iOS app wrapper verified live on booted **iPhone Duo (iOS 27.3)** simulator.
- **Important SwiftUI iOS 26+ lesson learned:** Inside `GlassEffectContainer`, apply `.glassEffect(...)` directly to the view **containing** the foreground icons/tiles (not to a `Color.clear` sibling inside a `ZStack`), otherwise `GlassEffectContainer` composites the frosted glass pass *over* the icons and blurs them out.

---

## 3. Exact Target Architecture in `fit-wizardly`

### Current Git State (IMPORTANT — Read Before Editing!)
- **Repo path:** `../fit-wizardly`
- **Current checked-out branch:** `feature/liquid-glass-vertical-navigation-bar` (local only, not pushed).
- **CRITICAL BRANCH NOTE:**
  - `feature/liquid-glass-vertical-navigation-bar` was created from `preview_b` (`03dfe053`), **which does NOT contain the foldable vertical navigation rail yet**.
  - The vertical navigation rail shown in the user's screenshot lives on branch **`adapt_app_foldables`** (`8af7d21b`, which already has `preview_b` merged into it!).
  - **First step before making code edits:** Rebase or reset `feature/liquid-glass-vertical-navigation-bar` onto `adapt_app_foldables` (e.g., `git reset --hard adapt_app_foldables` after confirming no local changes to keep, noting `ios/App/App.xcodeproj/project.xcworkspace/xcshareddata/swiftpm/Package.resolved` currently has a local modification).

### Existing Rail Files on `adapt_app_foldables`
1. `src/components/foldable/AdaptiveNavigationShell.tsx`
   - Renders `<NavigationRail>` when `useNavigationSurface()` returns a foldable/large-screen surface (`placement: 'leading' | 'trailing'`, `strip: boolean`).
   - Publishes `--app-shell-nav-{placement}` (and `--app-shell-strip-{placement}` on iPhone Duo strip) CSS variables on `<html>`.
   - Builds items via `buildMobileNavItems(...)` from `src/components/header/mobile-drawer-model.ts` (`Home`, `Create`, `Plan`, `Exercises`, `History`, `Analytics`, `Nutrition`, plus trainer items if enabled).
2. `src/components/ui/LiquidGlassNav.tsx`
   - Currently wraps `<div className="aetheric-rail__list">` in `<LiquidGlassSurface as={motion.nav} variant="pill" className="aetheric-rail ...">`.
   - Renders `<Link>` items with `framer-motion` `layoutId="aetheric-rail-indicator"` for the active indicator pill.
   - **Currently tap/click only** — does not yet have continuous press-hold-and-slide gesture tracking, velocity-stretched Liquid Glass droplet refraction, or haptic ticks when crossing items.
3. `src/index.css` — Contains the `.aetheric-rail` styles and `LiquidGlassSurface` styles.

---

## 4. Interaction, Physics & Visual Spec to Implement

### Core Interaction (Tap OR Press-Hold-and-Slide)
1. **Zero-delay pointer capture:** On `pointerdown` anywhere on the rail, immediately capture the pointer (`setPointerCapture`), activate the sliding state, highlight the item under the finger, and show the Liquid Glass droplet lens.
2. **Continuous vertical slide:** On `pointermove`, compute the continuous fractional slot index:
   $$i_{\text{frac}}(y) = \operatorname{clamp}\!\left(\frac{y - y_{\text{center}}(0)}{\text{itemPitch}},\; 0,\; N - 1\right)$$
   - Smoothly glide both the active squircle highlight and the vertical gradient indicator pill along the rail (`spring` physics).
   - Trigger a subtle selection haptic (`@capacitor/haptics` `Haptics.selectionChanged()` / `impact({ style: ImpactStyle.Light })`) each time the active slot index changes.
   - Cross-fade icon tint & subtle scale (`1.0 → 1.08×`) by proximity $p_k = \max(0, 1 - |i_{\text{animated}} - k|)$.
3. **Velocity-driven liquid droplet deformation (surface tension):**
   - Exponentially smoothed vertical velocity: $v_t = 0.45\,v_{t-1} + 0.55\,\Delta y$
   - Area-conserving stretch: $s_y = 1 + 0.28 \cdot \min(1, |v_t| / 38)$, $s_x = 1 / \sqrt{s_y}$
   - Droplet tracks `fingerY` (clamped inside rail bounds) with slight horizontal follow nudge, then springs away cleanly on release.
4. **Release / Cancel:**
   - On `pointerup`: navigate (`useNavigate()`) to the final `activeIndex` route and settle the active indicator & squircle with spring physics.
   - On `pointercancel` (or sliding far horizontally outside the rail): revert to the previously active route without navigating.
   - Respect `useMotionPreferences().shouldReduceMotion` (disable droplet stretch and spring overshoot when reduced motion is enabled) and preserve full keyboard/screen-reader accessibility on all `<Link>` items.

### Architectural Decision to Confirm with the User Before Coding
Because FitWizard is a **Capacitor (React + Vite) app** with native Android (`android/`) and iOS (`ios/`) wrappers, confirm which implementation track the user wants on `feature/liquid-glass-vertical-navigation-bar`:
1. **Track A — Upgrade React `LiquidGlassNav.tsx` (Cross-Platform Web + Android + iOS + iPhone Duo):**
   - Implement the pointer-captured tap-and-slide state machine, spring-gliding active squircle + indicator pill, Capacitor haptics, and an SVG `<feDisplacementMap>` + CSS `backdrop-filter` Liquid Glass droplet lens directly inside `src/components/ui/LiquidGlassNav.tsx`.
   - Works identically in Light Mode, Dark Mode, Leading/Trailing rail, iPhone Duo side strip, and browser tests.
2. **Track B — Native Android `Kyant0/AndroidLiquidGlass` Compose Overlay (True AGSL GPU Lens Refraction):**
   - Mount the proven `LiquidGlassNavRail` composable (from `dialer-keypad-mockup/android/.../rail/`) inside a transparent native `ComposeView` overlay over Capacitor's Android `WebView` when unfolded, syncing active route + theme + placement (`leading`/`trailing`) via a Capacitor plugin bridge, and keeping the React rail hidden on Android when the native overlay is active.
   - *Note:* Requires upgrading `fit-wizardly/android` to AGP 9.2.1 / Gradle 9.7.1 / Kotlin 2.4.21 / `compileSdk 37.2` to use `io.github.kyant0:backdrop:2.0.2` (currently `fit-wizardly/android` is on AGP `8.13.2` / `compileSdk 36`).
3. **Track C — Both:** Upgrade React `LiquidGlassNav.tsx` first (immediate cross-platform win + full test coverage), then optionally layer the native Android `AndroidLiquidGlass` overlay as a follow-up.

---

## 5. Quick Reference Links (Local Machine)
- **FitWizard repo:** `../fit-wizardly` (currently checked out on `feature/liquid-glass-vertical-navigation-bar`; target base branch with rail code is `adapt_app_foldables`).
- **Working Liquid Glass reference mockup repo:** `../dialer-keypad-mockup`
  - Android reusable rail: `android/app/src/main/java/com/linkohh/dialerkeypad/rail/LiquidGlassNavRail.kt`
  - Android gesture model & tests: `android/app/src/main/java/com/linkohh/dialerkeypad/rail/NavRailModel.kt`, `android/app/src/test/java/com/linkohh/dialerkeypad/rail/NavRailGestureTest.kt`
  - SwiftUI reusable rail: `Sources/DialerKeypad/LiquidGlassNavRailView.swift`
