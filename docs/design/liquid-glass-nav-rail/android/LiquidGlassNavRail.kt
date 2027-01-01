package com.linkohh.dialerkeypad.rail

import android.os.Build
import androidx.compose.animation.core.Spring
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.spring
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.gestures.awaitEachGesture
import androidx.compose.foundation.gestures.awaitFirstDown
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.onGloballyPositioned
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.onClick
import androidx.compose.ui.semantics.role
import androidx.compose.ui.semantics.selected
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.dp
import androidx.compose.ui.zIndex
import com.kyant.backdrop.Backdrop
import com.kyant.backdrop.backdrops.LayerBackdrop
import com.kyant.backdrop.backdrops.layerBackdrop
import com.kyant.backdrop.drawBackdrop
import com.kyant.backdrop.effects.blur
import com.kyant.backdrop.effects.lens
import com.kyant.backdrop.effects.vibrancy
import com.kyant.shapes.Capsule
import com.kyant.shapes.RoundedRectangle
import kotlin.math.abs
import kotlin.math.roundToInt

/**
 * Color & surface tokens measured directly from the 7-icon reference frosted bar image.
 */
object NavRailGlassTokens {
    val SlateIconInk = Color(0xFF5D586F)       // Deep cool slate-plum outline icons
    val FrostedShellFill = Color(0xFFF0F6FC)   // Outer capsule frost tint
    val InactiveTileFill = Color(0xFFF1F5FB)   // Subtle squircle frost tint
    val InactiveTileRim = Color(0xFFE3E8F4)    // Delicate cool-white tile border
    val BottomVioletRim = Color(0xFFD5AFF8)    // Signature iridescent lilac-violet bottom rim

    val ActiveTopRose = Color(0xFFF37EE0)      // Top-left orchid rose (#F17CDF)
    val ActiveMidMagenta = Color(0xFFE057EE)   // Mid electric magenta (#E15FEB)
    val ActiveBottomViolet = Color(0xFFCC38F7) // Bottom-right vivid violet (#D141F5)

    val IndicatorTopViolet = Color(0xFF8E54F2) // Top violet of left indicator pill
    val IndicatorBottomPink = Color(0xFFF1458E)// Bottom rose-pink of left indicator pill

    val ActiveSquircleBrush: Brush
        get() = Brush.linearGradient(
            colors = listOf(ActiveTopRose, ActiveMidMagenta, ActiveBottomViolet),
            start = Offset.Zero,
            end = Offset(Float.POSITIVE_INFINITY, Float.POSITIVE_INFINITY)
        )

    val IndicatorPillBrush: Brush
        get() = Brush.verticalGradient(
            colors = listOf(IndicatorTopViolet, IndicatorBottomPink)
        )

    val OuterCapsuleRimBrush: Brush
        get() = Brush.verticalGradient(
            colors = listOf(
                Color.White.copy(alpha = 0.96f),
                Color.White.copy(alpha = 0.62f),
                BottomVioletRim.copy(alpha = 0.90f)
            )
        )

    val DropletRimBrush: Brush
        get() = Brush.linearGradient(
            colors = listOf(
                Color.White.copy(alpha = 0.98f),
                ActiveTopRose.copy(alpha = 0.72f),
                BottomVioletRim.copy(alpha = 0.92f)
            )
        )
}

/**
 * Self-contained, portable **Liquid Glass Vertical Navigation Bar** replicating the reference image
 * and adding tap + press-hold-and-slide optical Liquid Glass refraction via `Kyant0/AndroidLiquidGlass`.
 *
 * ### 3-Layer Optical Pipeline:
 * 1. `sceneBackdrop`: Records the background content underneath the bar so the outer frosted `Capsule()`
 *    blurs and refracts real background colors.
 * 2. `railCompositeBackdrop`: Records `sceneBackdrop` + the frosted rail + all 7 squircle tiles & icons.
 * 3. `SlidingLiquidDroplet`: Rendered *above* `railCompositeBackdrop` while the user presses or slides,
 *    using `lens(..., chromaticAberration = true, depthEffect = true)` to optically magnify and warp
 *    the icons, active gradient pill, and background beneath the user's finger in real time!
 */
@Composable
fun LiquidGlassNavRail(
    items: List<NavRailSection>,
    selectedIndex: Int,
    onSelectIndex: (Int) -> Unit,
    sceneBackdrop: Backdrop,
    railCompositeBackdrop: LayerBackdrop,
    modifier: Modifier = Modifier,
    tileSize: Dp = 50.dp,
    itemSpacing: Dp = 22.dp,
    verticalPadding: Dp = 22.dp
) {
    val density = LocalDensity.current
    val haptics = LocalHapticFeedback.current

    // Exact proportions from the 152x766 reference bar image:
    // - Outer capsule width = 1.88 * tileSize (leaves symmetric left/right frosted gutters)
    // - Left indicator pill sits inside the left gutter, 0.21 * tileSize left of centered tile
    val capsuleWidth = tileSize * 1.88f
    val tileCornerRadius = tileSize * 0.30f
    val iconSize = tileSize * 0.52f
    val indicatorWidth = (tileSize * 0.095f).coerceAtLeast(4.5.dp)
    val indicatorBaseHeight = tileSize * 0.88f
    val indicatorGapFromTile = tileSize * 0.21f

    val tileSizePx = with(density) { tileSize.toPx() }
    val itemSpacingPx = with(density) { itemSpacing.toPx() }
    val verticalPaddingPx = with(density) { verticalPadding.toPx() }
    val capsuleWidthPx = with(density) { capsuleWidth.toPx() }

    val layoutMetrics = remember(items.size, tileSizePx, verticalPaddingPx, itemSpacingPx) {
        NavRailLayoutMetrics(
            itemCount = items.size,
            tileSizePx = tileSizePx,
            verticalPaddingPx = verticalPaddingPx,
            itemSpacingPx = itemSpacingPx
        )
    }
    val totalHeightDp = with(density) { layoutMetrics.totalHeightPx.toDp() }

    var gesture by remember(layoutMetrics) {
        mutableStateOf(
            NavRailGestureState(
                metrics = layoutMetrics,
                selectedIndex = selectedIndex.coerceIn(0, items.lastIndex),
                activeIndex = selectedIndex.coerceIn(0, items.lastIndex)
            )
        )
    }

    // Keep external selectedIndex in sync when not actively dragging.
    if (!gesture.isPressed && gesture.selectedIndex != selectedIndex) {
        gesture = gesture.selectDirectly(selectedIndex)
    }

    val latestOnSelect by rememberUpdatedState(onSelectIndex)

    // Smooth spring-animated fractional index drives BOTH the glowing magenta-violet squircle
    // AND the left-gutter purple-pink indicator pill so they glide like liquid along the rail!
    val animatedFractionalIndex by animateFloatAsState(
        targetValue = gesture.fractionalIndex,
        animationSpec = spring(
            dampingRatio = if (gesture.isPressed) 0.78f else 0.68f,
            stiffness = if (gesture.isPressed) Spring.StiffnessMedium else Spring.StiffnessMediumLow
        ),
        label = "railGlideIndex"
    )

    val dropletAlpha by animateFloatAsState(
        targetValue = if (gesture.isPressed) 1f else 0f,
        animationSpec = spring(dampingRatio = 0.8f, stiffness = Spring.StiffnessMedium),
        label = "dropletVisibility"
    )

    val dropletScale by animateFloatAsState(
        targetValue = if (gesture.isPressed) 1.24f else 0.86f,
        animationSpec = spring(dampingRatio = 0.60f, stiffness = Spring.StiffnessMediumLow),
        label = "dropletScale"
    )

    Box(
        modifier = modifier
            .width(capsuleWidth)
            .height(totalHeightDp)
            .pointerInput(layoutMetrics) {
                awaitEachGesture {
                    val down = awaitFirstDown(requireUnconsumed = false)
                    down.consume()
                    val started = gesture.onDown(down.position.x, down.position.y)
                    if (started.activeIndex != gesture.displayedIndex) {
                        haptics.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                    } else {
                        haptics.performHapticFeedback(HapticFeedbackType.LongPress)
                    }
                    gesture = started
                    latestOnSelect(started.activeIndex)

                    var completedNormally = false
                    try {
                        while (true) {
                            val event = awaitPointerEvent()
                            val change = event.changes.firstOrNull { it.id == down.id }
                                ?: event.changes.firstOrNull()
                                ?: break

                            if (!change.pressed) {
                                val finalMove = gesture.onMove(change.position.x, change.position.y)
                                val committed = finalMove.onUp()
                                gesture = committed
                                latestOnSelect(committed.selectedIndex)
                                change.consume()
                                completedNormally = true
                                break
                            }

                            var current = gesture
                            for (sample in change.historical) {
                                val next = current.onMove(sample.position.x, sample.position.y)
                                if (next.activeIndex != current.activeIndex) {
                                    haptics.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                                    latestOnSelect(next.activeIndex)
                                }
                                current = next
                            }

                            val next = current.onMove(change.position.x, change.position.y)
                            if (next.activeIndex != current.activeIndex) {
                                haptics.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                                latestOnSelect(next.activeIndex)
                            }
                            gesture = next
                            change.consume()
                        }
                    } finally {
                        if (!completedNormally) {
                            gesture = gesture.onCancel()
                        }
                    }
                }
            }
    ) {
        // Recorded rail layer: captured into `railCompositeBackdrop` so the floating
        // finger-tracking Liquid Glass droplet refracts the rail tiles & icons underneath!
        Box(
            modifier = Modifier
                .size(width = capsuleWidth, height = totalHeightDp)
                .layerBackdrop(railCompositeBackdrop)
        ) {
            // 1. Outer Frosted Stadium Capsule (refracts `sceneBackdrop`)
            val outerCapsule = Capsule()
            Box(
                modifier = Modifier
                    .size(width = capsuleWidth, height = totalHeightDp)
                    .shadow(
                        elevation = 20.dp,
                        shape = outerCapsule,
                        ambientColor = NavRailGlassTokens.BottomVioletRim,
                        spotColor = NavRailGlassTokens.ActiveMidMagenta.copy(alpha = 0.45f)
                    )
                    .drawBackdrop(
                        backdrop = sceneBackdrop,
                        shape = { outerCapsule },
                        effects = {
                            vibrancy()
                            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                                blur(24.dp.toPx())
                            }
                            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                                lens(
                                    refractionHeight = 14.dp.toPx(),
                                    refractionAmount = 26.dp.toPx(),
                                    depthEffect = true,
                                    chromaticAberration = false
                                )
                            }
                        },
                        onDrawSurface = {
                            drawRect(NavRailGlassTokens.FrostedShellFill.copy(alpha = 0.64f))
                        }
                    )
                    .border(
                        width = 1.3.dp,
                        brush = NavRailGlassTokens.OuterCapsuleRimBrush,
                        shape = outerCapsule
                    )
            )

            val tileCenterX = capsuleWidthPx * 0.5f
            val tileLeftPx = (tileCenterX - tileSizePx * 0.5f).roundToInt()

            // 2. Inactive Squircle Tiles along the centered spine
            val tileShape = RoundedRectangle(tileCornerRadius)
            items.forEachIndexed { index, item ->
                val centerY = layoutMetrics.centerYForIndex(index)
                val topPx = (centerY - tileSizePx * 0.5f).roundToInt()
                val proximity = (1f - abs(animatedFractionalIndex - index)).coerceIn(0f, 1f)

                Box(
                    modifier = Modifier
                        .offset { IntOffset(tileLeftPx, topPx) }
                        .size(tileSize)
                        .clip(tileShape)
                        .background(
                            NavRailGlassTokens.InactiveTileFill.copy(alpha = 0.68f * (1f - proximity * 0.7f))
                        )
                        .border(
                            width = 1.dp,
                            color = NavRailGlassTokens.InactiveTileRim.copy(alpha = 0.9f * (1f - proximity)),
                            shape = tileShape
                        )
                        .semantics {
                            role = Role.Tab
                            selected = index == gesture.displayedIndex
                            contentDescription = item.title
                            onClick(label = "Select ${item.title}") {
                                gesture = gesture.selectDirectly(index)
                                latestOnSelect(index)
                                true
                            }
                        }
                )
            }

            // 3. Gliding Active Magenta-Violet Squircle Pill (#F17CDF -> #E15FEB -> #D141F5)
            val glidingCenterY =
                layoutMetrics.centerYForIndex(0) + animatedFractionalIndex * layoutMetrics.itemPitchPx
            val activeTopPx = (glidingCenterY - tileSizePx * 0.5f).roundToInt()
            val stretch = gesture.dropletStretch

            Box(
                modifier = Modifier
                    .offset { IntOffset(tileLeftPx, activeTopPx) }
                    .size(tileSize)
                    .graphicsLayer {
                        scaleX = if (gesture.isPressed) stretch.scaleX * 1.04f else 1f
                        scaleY = if (gesture.isPressed) stretch.scaleY * 1.04f else 1f
                    }
                    .shadow(
                        elevation = 14.dp,
                        shape = tileShape,
                        ambientColor = NavRailGlassTokens.ActiveMidMagenta,
                        spotColor = NavRailGlassTokens.ActiveBottomViolet
                    )
                    .clip(tileShape)
                    .background(NavRailGlassTokens.ActiveSquircleBrush)
                    .background(
                        Brush.linearGradient(
                            colors = listOf(
                                Color.White.copy(alpha = 0.32f),
                                Color.Transparent
                            ),
                            start = Offset.Zero,
                            end = Offset(tileSizePx * 0.7f, tileSizePx * 0.7f)
                        )
                    )
                    .border(
                        width = 1.dp,
                        color = Color.White.copy(alpha = 0.65f),
                        shape = tileShape
                    )
            )

            // 4. Gliding Left-Gutter Vertical Gradient Pill Indicator (#8E54F2 -> #F1458E)
            val indicatorWidthPx = with(density) { indicatorWidth.toPx() }
            val indicatorGapPx = with(density) { indicatorGapFromTile.toPx() }
            val indicatorHeightStretch = if (gesture.isPressed) stretch.scaleY else 1f
            val indicatorHeightDp = indicatorBaseHeight * indicatorHeightStretch
            val indicatorHeightPx = with(density) { indicatorHeightDp.toPx() }
            val indicatorLeftPx = (tileLeftPx - indicatorGapPx - indicatorWidthPx).roundToInt()
            val indicatorTopPx = (glidingCenterY - indicatorHeightPx * 0.5f).roundToInt()

            Box(
                modifier = Modifier
                    .offset { IntOffset(indicatorLeftPx, indicatorTopPx) }
                    .width(indicatorWidth)
                    .height(indicatorHeightDp)
                    .shadow(
                        elevation = 6.dp,
                        shape = Capsule(),
                        ambientColor = NavRailGlassTokens.IndicatorTopViolet,
                        spotColor = NavRailGlassTokens.IndicatorBottomPink
                    )
                    .clip(Capsule())
                    .background(NavRailGlassTokens.IndicatorPillBrush)
            )

            // 5. Crisp Line-Art Icons rendered on top of the active/inactive squircles
            items.forEachIndexed { index, item ->
                val centerY = layoutMetrics.centerYForIndex(index)
                val topPx = (centerY - tileSizePx * 0.5f).roundToInt()
                val proximity = (1f - abs(animatedFractionalIndex - index)).coerceIn(0f, 1f)
                val iconTint = lerpColor(
                    start = NavRailGlassTokens.SlateIconInk,
                    stop = Color.White,
                    fraction = proximity
                )
                val iconScale = 1f + 0.08f * proximity

                Box(
                    modifier = Modifier
                        .offset { IntOffset(tileLeftPx, topPx) }
                        .size(tileSize)
                        .graphicsLayer {
                            scaleX = iconScale
                            scaleY = iconScale
                        },
                    contentAlignment = Alignment.Center
                ) {
                    ReferenceNavRailIcon(
                        section = item,
                        tint = iconTint,
                        iconSize = iconSize
                    )
                }
            }
        }

        // 6. Live Finger-Tracking Optical Liquid Glass Droplet Lens (`Kyant0/AndroidLiquidGlass`)
        // Rendered OUTSIDE `railCompositeBackdrop` so its AGSL `lens` refracts the icons,
        // glowing magenta squircle, left indicator bar, and background cards in real time!
        if (dropletAlpha > 0.01f) {
            val lensWidthDp = tileSize * 1.38f * dropletScale
            val lensHeightDp = tileSize * 1.26f * dropletScale
            val lensWidthPx = with(density) { lensWidthDp.toPx() }
            val lensHeightPx = with(density) { lensHeightDp.toPx() }
            val lensCornerRadius = lensHeightDp * 0.42f
            val lensShape = RoundedRectangle(lensCornerRadius)

            val fingerCenterY = if (gesture.isPressed) {
                gesture.fingerYPx
            } else {
                layoutMetrics.centerYForIndex(gesture.selectedIndex)
            }
            // Subtle horizontal follow (clamped close to rail spine so droplet stays anchored)
            val railCenterX = capsuleWidthPx * 0.5f
            val horizontalNudge = if (gesture.isPressed) {
                ((gesture.fingerXPx - railCenterX) * 0.22f)
                    .coerceIn(-tileSizePx * 0.25f, tileSizePx * 0.25f)
            } else {
                0f
            }
            val stretch = gesture.dropletStretch

            Box(
                modifier = Modifier
                    .zIndex(5f)
                    .offset {
                        IntOffset(
                            x = (railCenterX + horizontalNudge - lensWidthPx * 0.5f).roundToInt(),
                            y = (fingerCenterY - lensHeightPx * 0.5f).roundToInt()
                        )
                    }
                    .size(width = lensWidthDp, height = lensHeightDp)
                    .graphicsLayer {
                        alpha = dropletAlpha
                        scaleX = stretch.scaleX
                        scaleY = stretch.scaleY
                    }
                    .shadow(
                        elevation = 16.dp,
                        shape = lensShape,
                        ambientColor = NavRailGlassTokens.ActiveMidMagenta,
                        spotColor = NavRailGlassTokens.BottomVioletRim
                    )
                    .drawBackdrop(
                        backdrop = railCompositeBackdrop,
                        shape = { lensShape },
                        effects = {
                            vibrancy()
                            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                                blur(1.2.dp.toPx())
                            }
                            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                                lens(
                                    refractionHeight = 22.dp.toPx(),
                                    refractionAmount = 44.dp.toPx(),
                                    depthEffect = true,
                                    chromaticAberration = true
                                )
                            }
                        },
                        onDrawSurface = {
                            // Subtle specular liquid sheen inside the glass droplet
                            drawRect(
                                brush = Brush.linearGradient(
                                    colors = listOf(
                                        Color.White.copy(alpha = 0.24f),
                                        NavRailGlassTokens.ActiveTopRose.copy(alpha = 0.10f),
                                        Color.Transparent
                                    ),
                                    start = Offset.Zero,
                                    end = Offset(size.width, size.height)
                                )
                            )
                        }
                    )
                    .border(
                        width = 1.6.dp,
                        brush = NavRailGlassTokens.DropletRimBrush,
                        shape = lensShape
                    )
            )
        }
    }
}

private fun lerpColor(start: Color, stop: Color, fraction: Float): Color {
    val t = fraction.coerceIn(0f, 1f)
    return Color(
        red = start.red + (stop.red - start.red) * t,
        green = start.green + (stop.green - start.green) * t,
        blue = start.blue + (stop.blue - start.blue) * t,
        alpha = start.alpha + (stop.alpha - start.alpha) * t
    )
}
