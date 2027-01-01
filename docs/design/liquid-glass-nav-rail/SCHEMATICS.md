# Liquid Glass Vertical Navigation Bar — Architectural Schematics

This document provides the complete **geometry, color tokens, 3-layer optical shader architecture, and tap-or-slide gesture physics** to drop your 7-icon **Liquid Glass Vertical Navigation Bar** into another project.

---

## 1. Dimensional Blueprint (Scale-Invariant Ratios)

All measurements below were extracted sub-pixel from your `152 × 766` source bar image and expressed relative to a single parameter **`T` (`tileSize`, e.g. `48.dp`–`54.dp`)** so the bar scales cleanly to any phone, foldable, or tablet height:

| Element | Reference (`px`) | Parametric Formula (`T` = `tileSize`) | Recommended Mobile (`T = 50.dp`) |
| :--- | :--- | :--- | :--- |
| **Outer Capsule Width** | `118 px` | `1.88 × T` | `94.dp` |
| **Outer Capsule Shape** | Full stadium | `Capsule()` (`radius = 0.94 × T`) | `47.dp` radius |
| **Outer Vertical Padding** | `45 px` | `0.42 × T` | `21.dp` top & bottom |
| **Squircle Tile Size** | `59 × 59 px` | `1.00 × T` (centered at `X = width / 2`) | `50.dp × 50.dp` |
| **Tile Corner Radius** | `18 px` (G2 continuous) | `0.30 × T` | `15.dp` (G2 squircle) |
| **Inter-Tile Vertical Gap** | `44 px` (`103 px` pitch) | `0.38 × T` – `0.72 × T` (adaptive to height) | `19.dp` (`69.dp` pitch) |
| **Line-Art Icon Size** | `31 px` (`2.5 px` stroke) | `0.52 × T` (`stroke = 0.082 × iconSize`) | `26.dp` (`2.1.dp` round stroke) |
| **Left Indicator Pill Size** | `6 × 55 px` | `width = 0.095 × T`, `height = 0.88 × T` | `4.8.dp × 44.dp` |
| **Left Indicator X-Offset** | `13 px` left of tile | `tileLeft - 0.21 × T - indicatorWidth` | `10.5.dp` left of squircle |
| **Sliding Glass Droplet** | Dynamic on press/slide | `width = 1.38 × T × 1.24`, `height = 1.26 × T × 1.24` | `85.dp × 78.dp` (`radius = 0.42 × H`) |

> [!IMPORTANT]
> **Horizontal Spine Invariant:** All 7 squircle tiles (`Home`, `Create`, `Vision`, `Workouts`, `History`, `Analytics`, `Nutrition`) sit dead-center on `X = capsuleWidth / 2`. The purple-to-pink vertical indicator pill (`6 × 55 px`) lives inside the **left translucent gutter** between the outer capsule wall and the active squircle's left edge—never shifting the tiles off-center.

---

## 2. Color & Surface Tokens

| Token | Hex / Value | Role |
| :--- | :--- | :--- |
| `FrostedShellFill` | `#F0F6FC` @ `64%` alpha | Outer stadium capsule tint over blurred backdrop |
| `OuterCapsuleRimBrush` | `#FFFFFF` (`96%`) → `#FFFFFF` (`62%`) → `#D5AFF8` (`90%`) | Vertical specular top-white to bottom-lilac rim (`1.3.dp`) |
| `InactiveTileFill` | `#F1F5FB` @ `68%` alpha | Subtle frosted squircle well for unselected items |
| `InactiveTileRim` | `#E3E8F4` @ `90%` alpha | `1.dp` cool frost outline around inactive squircles |
| `SlateIconInk` | `#5D586F` (deepest stroke `#463C55`) | Inactive rounded-stroke vector icons |
| `ActiveSquircleBrush` | `#F37EE0` → `#E057EE` → `#CC38F7` (`135°` diagonal) | Glowing rose-magenta-violet active squircle fill |
| `ActiveIconInk` | `#FFFFFF` | Active icon stroke color (cross-faded by proximity) |
| `IndicatorPillBrush` | `#8E54F2` (top) → `#F1458E` (bottom) | Vertical left-gutter indicator capsule + soft violet-pink glow |

---

## 3. Three-Layer Optical Refraction Pipeline (`Kyant0/AndroidLiquidGlass`)

To make the sliding Liquid Glass droplet refract **both** the app's background content **and** the navigation bar's own icons and magenta pill underneath your finger, use **two nested `LayerBackdrop` captures** plus an **unrecorded top lens layer**:

```mermaid
flowchart TD
    subgraph L1["Layer 1: App Content (Recorded into sceneBackdrop)"]
        BG["App Screen / Scrollable Cards / Charts"]
    end

    subgraph L2["Layer 2: Navigation Rail (Recorded into railCompositeBackdrop)"]
        SHELL["Outer Stadium Capsule\ndrawBackdrop(sceneBackdrop)\nvibrancy + blur(24dp) + lens(14dp, 26dp)"]
        TILES["7 Centered G2 Squircles + Gliding Active Pill + Left Indicator + Vector Icons"]
        SHELL --> TILES
    end

    subgraph L3["Layer 3: Finger-Tracking Liquid Droplet (Rendered ABOVE railCompositeBackdrop)"]
        PUCK["SlidingLiquidDroplet\ndrawBackdrop(railCompositeBackdrop)\nvibrancy + blur(1.2dp) + lens(22dp, 44dp, chromaticAberration=true, depthEffect=true)"]
    end

    L1 -->|"Modifier.layerBackdrop(sceneBackdrop)"| SHELL
    L1 -->|"Inherited in hierarchy"| L2
    L2 -->|"Modifier.layerBackdrop(railCompositeBackdrop)"| PUCK
```

> [!WARNING]
> **Feedback-Loop Rule:** Never place `SlidingLiquidDroplet` *inside* the `Box` that has `.layerBackdrop(railCompositeBackdrop)`. Keep the droplet as a sibling *outside* `railCompositeBackdrop` (`zIndex = 5f`) so it samples the recorded rail cleanly without recursive self-sampling.

---

## 4. Tap-or-Slide Gesture State Machine & Droplet Physics

A single raw pointer loop (`awaitEachGesture` + `awaitFirstDown(requireUnconsumed = false)`) handles **both** instant taps and continuous press-hold-and-slide with zero hold delay:

```mermaid
stateDiagram-v2
    [*] --> Idle
    Idle --> Sliding: Pointer Down (y0)\nSnap activeIndex = nearest(y0)\nShow Liquid Droplet + Haptic
    Sliding --> Sliding: Pointer Move (y + historical samples)\nUpdate fingerY, smoothed velocityY,\nfractionalIndex & activeIndex (+ Haptic on slot cross)
    Sliding --> Idle: Pointer Up\nCommit selectedIndex = activeIndex\nSpring-settle pill & fade droplet
    Sliding --> Idle: Pointer Cancel\nRevert activeIndex = selectedIndex
```

### Continuous Glide & Surface-Tension Equations

1. **Continuous Fractional Slot Index** (drives smooth spring gliding between icons $0 \dots N-1$):
   $$i_{\text{frac}}(y) = \operatorname{clamp}\!\left(\frac{y - y_{\text{center}}(0)}{\text{tileSize} + \text{itemSpacing}},\; 0,\; N - 1\right)$$

2. **Exponentially Smoothed Vertical Velocity** (per pointer frame $\Delta y = y_t - y_{t-1}$):
   $$v_t = 0.45\,v_{t-1} + 0.55\,\Delta y$$

3. **Area-Conserving Liquid Droplet Stretch** (elongates vertically along fast slides while narrowing horizontally like real surface tension):
   $$s_y = 1 + 0.28 \cdot \min\!\left(1,\; \frac{|v_t|}{38\text{ px}}\right), \qquad s_x = \frac{1}{\sqrt{s_y}}$$

4. **Icon Proximity Cross-Fade** (smoothly transitions icon stroke `#5D586F → #FFFFFF` and scale `1.0 → 1.08×` as the active pill passes under each icon):
   $$p_k = \max\!\left(0,\; 1 - |i_{\text{animated}} - k|\right)$$

---

## 5. Drop-In Android Integration Checklist

### A. Gradle Dependencies (`gradle/libs.versions.toml` & `app/build.gradle.kts`)
Requires **AGP 9.1+**, **Kotlin 2.4.21**, and **`compileSdk` 37.2** (`minSdk` can stay `26`+; AGSL `lens` activates on Android 13 / API 33+ and `blur` on Android 12 / API 31+):

```kotlin
// app/build.gradle.kts
android {
    compileSdk {
        version = release(37) { minorApiLevel = 2 }
    }
    defaultConfig {
        minSdk = 26
    }
}

dependencies {
    implementation("io.github.kyant0:backdrop:2.0.2") // Kyant0/AndroidLiquidGlass
    implementation("io.github.kyant0:shapes:1.2.1")   // G2 continuous RoundedRectangle & Capsule
}
```

### B. Self-Contained Source Files to Copy into Your Project
Copy these 3 modular files directly from this workspace into your Android project:

1. `NavRailModel.kt` — Pure layout metrics, continuous fractional index math, velocity stretch, and gesture state machine (verified by `NavRailGestureTest.kt`).
2. `NavRailIcons.kt` — Custom rounded-stroke Canvas vector icons matching all 7 icons in your bar (`Home`, `Create`, `Vision`, `Workouts`, `History`, `Analytics`, `Nutrition`).
3. `LiquidGlassNavRail.kt` — Drop-in `@Composable fun LiquidGlassNavRail(...)`.

### C. Minimal Host Wiring in Your Screen
```kotlin
val sceneBackdrop = rememberLayerBackdrop()
val railCompositeBackdrop = rememberLayerBackdrop()
var selectedIndex by remember { mutableIntStateOf(2) }

Box(Modifier.fillMaxSize()) {
    // 1. Wrap your main screen content in BOTH layer backdrops:
    //    Wait — only sceneBackdrop wraps main content; LiquidGlassNavRail records itself into railCompositeBackdrop!
    Box(
        Modifier
            .fillMaxSize()
            .layerBackdrop(sceneBackdrop)
    ) {
        YourAppContent(
            selectedSection = NavRailSection.entries[selectedIndex],
            contentPaddingStart = 108.dp // Leave room for docked left rail
        )
    }

    // 2. Float the Liquid Glass bar on the left edge (e.g. on foldable / tablet / Duo inner display)
    LiquidGlassNavRail(
        items = NavRailSection.entries,
        selectedIndex = selectedIndex,
        onSelectIndex = { selectedIndex = it },
        sceneBackdrop = sceneBackdrop,
        railCompositeBackdrop = railCompositeBackdrop,
        tileSize = 48.dp,
        modifier = Modifier
            .align(Alignment.CenterStart)
            .padding(start = 14.dp)
    )
}
```

### D. SwiftUI & Hybrid / Capacitor Options
- **Native iOS 26+ SwiftUI:** Copy `LiquidGlassNavRailView.swift` and `LiquidGlassTheme.swift` (uses `GlassEffectContainer`, `.glassEffect(.regular)`, and `.glassEffect(.clear.interactive())` for the sliding droplet).
- **If Your Target Project Is a Capacitor Web App (e.g. `fit-wizardly`):**
  - **Option 1 (True Native GPU Shaders):** Attach `LiquidGlassNavRail` as a native transparent `ComposeView` overlay on Android (and `UIHostingController` overlay on iOS) docked over the Capacitor `WebView` when unfolded, forwarding `onSelectIndex` events via a lightweight Capacitor plugin bridge.
  - **Option 2 (Pure Web / React / CSS + SVG Shader):** Replicate the exact state machine in TypeScript Pointer Events (`onPointerDown` / `onPointerMove` with `setPointerCapture`) paired with `backdrop-filter: blur(20px) saturate(160%)` on the outer stadium pill and an inline `<svg><filter><feDisplacementMap>` lens filter on the sliding droplet element.
