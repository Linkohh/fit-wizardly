package com.linkohh.dialerkeypad.rail

import kotlin.math.abs
import kotlin.math.max
import kotlin.math.min
import kotlin.math.sqrt

enum class NavRailSection(val title: String, val subtitle: String) {
    Home("Home", "Daily overview & readiness"),
    Create("Quick Add", "Log workout, meal, or metric"),
    Vision("Body Vision", "Visual posture & form preview"),
    Workouts("Workouts", "Strength & hypertrophy sessions"),
    History("History", "Past logs & personal records"),
    Analytics("Analytics", "Volume, recovery & trend charts"),
    Nutrition("Nutrition", "Macros, hydration & meal targets")
}

/**
 * Parametric geometry derived directly from the 152x766 reference bar image:
 * - Outer capsule width = 118px (~1.97 * tileSize)
 * - 7 centered squircle tiles = 60x60px, cornerRadius = 0.30 * tileSize
 * - Left-gutter gradient indicator pill = 0.10 * tileSize wide, 0.90 * tileSize tall,
 *   offset 0.22 * tileSize to the left of the tile's left edge.
 */
data class NavRailLayoutMetrics(
    val itemCount: Int,
    val tileSizePx: Float,
    val verticalPaddingPx: Float,
    val itemSpacingPx: Float
) {
    val safeItemCount: Int = max(1, itemCount)
    val safeTileSizePx: Float = max(1f, tileSizePx)
    val itemPitchPx: Float = safeTileSizePx + max(0f, itemSpacingPx)
    val totalHeightPx: Float =
        verticalPaddingPx * 2f + safeItemCount * safeTileSizePx + (safeItemCount - 1) * max(0f, itemSpacingPx)

    fun centerYForIndex(index: Int): Float {
        val clamped = index.coerceIn(0, safeItemCount - 1)
        return verticalPaddingPx + safeTileSizePx * 0.5f + clamped * itemPitchPx
    }

    fun nearestIndexAt(yPx: Float): Int {
        if (!yPx.isFinite() || safeItemCount <= 1) return 0
        val relative = yPx - (verticalPaddingPx + safeTileSizePx * 0.5f)
        val rawIndex = (relative / itemPitchPx) + 0.5f
        return rawIndex.toInt().coerceIn(0, safeItemCount - 1)
    }

    fun clampedFingerY(yPx: Float): Float {
        if (!yPx.isFinite()) return centerYForIndex(0)
        val minY = verticalPaddingPx + safeTileSizePx * 0.35f
        val maxY = totalHeightPx - verticalPaddingPx - safeTileSizePx * 0.35f
        return yPx.coerceIn(minY, max(minY, maxY))
    }

    /**
     * Continuous fractional index (e.g. 2.35 while sliding from Vision [2] toward Workouts [3]),
     * enabling smooth continuous interpolation of the indicator bar and active glow.
     */
    fun fractionalIndexAt(yPx: Float): Float {
        if (!yPx.isFinite() || safeItemCount <= 1) return 0f
        val clampedY = clampedFingerY(yPx)
        val firstCenter = centerYForIndex(0)
        return ((clampedY - firstCenter) / itemPitchPx).coerceIn(0f, (safeItemCount - 1).toFloat())
    }
}

data class VerticalDropletStretch(
    val scaleX: Float,
    val scaleY: Float
) {
    companion object {
        val Identity = VerticalDropletStretch(scaleX = 1f, scaleY = 1f)

        fun fromVelocityY(velocityYPx: Float, maxStretch: Float = 0.28f): VerticalDropletStretch {
            if (!velocityYPx.isFinite()) return Identity
            val speed = abs(velocityYPx)
            if (speed < 0.6f) return Identity
            val normalized = min(1f, speed / 38f)
            val stretch = normalized * maxStretch
            val sy = 1f + stretch
            val sx = 1f / sqrt(sy)
            return VerticalDropletStretch(scaleX = sx, scaleY = sy)
        }
    }
}

data class NavRailGestureState(
    val metrics: NavRailLayoutMetrics,
    val selectedIndex: Int = 2, // Default to Vision (3rd icon) matching reference image
    val isPressed: Boolean = false,
    val activeIndex: Int = 2,
    val fingerYPx: Float = 0f,
    val fingerXPx: Float = 0f,
    val velocityYPx: Float = 0f,
    val visitedIndices: List<Int> = emptyList()
) {
    val displayedIndex: Int
        get() = if (isPressed) activeIndex else selectedIndex

    val fractionalIndex: Float
        get() = if (isPressed) metrics.fractionalIndexAt(fingerYPx) else selectedIndex.toFloat()

    val dropletStretch: VerticalDropletStretch
        get() = if (isPressed) VerticalDropletStretch.fromVelocityY(velocityYPx) else VerticalDropletStretch.Identity

    fun onDown(xPx: Float, yPx: Float): NavRailGestureState {
        val hitIndex = metrics.nearestIndexAt(yPx)
        val clampedY = metrics.clampedFingerY(yPx)
        return copy(
            isPressed = true,
            activeIndex = hitIndex,
            fingerXPx = xPx,
            fingerYPx = clampedY,
            velocityYPx = 0f,
            visitedIndices = listOf(hitIndex)
        )
    }

    fun onMove(xPx: Float, yPx: Float): NavRailGestureState {
        if (!isPressed) return this
        val clampedY = metrics.clampedFingerY(yPx)
        val dy = clampedY - fingerYPx
        val smoothedVelocityY = velocityYPx * 0.45f + dy * 0.55f
        val hitIndex = metrics.nearestIndexAt(clampedY)
        val updatedVisited = if (visitedIndices.lastOrNull() != hitIndex) {
            visitedIndices + hitIndex
        } else {
            visitedIndices
        }
        return copy(
            activeIndex = hitIndex,
            fingerXPx = xPx,
            fingerYPx = clampedY,
            velocityYPx = smoothedVelocityY,
            visitedIndices = updatedVisited
        )
    }

    fun onUp(): NavRailGestureState {
        if (!isPressed) return this
        return copy(
            selectedIndex = activeIndex,
            isPressed = false,
            velocityYPx = 0f,
            visitedIndices = emptyList()
        )
    }

    fun onCancel(): NavRailGestureState = copy(
        isPressed = false,
        activeIndex = selectedIndex,
        velocityYPx = 0f,
        visitedIndices = emptyList()
    )

    fun selectDirectly(index: Int): NavRailGestureState {
        val clamped = index.coerceIn(0, metrics.safeItemCount - 1)
        return copy(
            selectedIndex = clamped,
            activeIndex = clamped,
            isPressed = false,
            velocityYPx = 0f,
            visitedIndices = emptyList()
        )
    }
}
