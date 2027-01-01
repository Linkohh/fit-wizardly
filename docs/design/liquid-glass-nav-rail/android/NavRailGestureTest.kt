package com.linkohh.dialerkeypad.rail

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class NavRailGestureTest {
    // 7 items, 60px tile, 22px vertical padding, 43px gap -> 103px center-to-center pitch
    private val metrics = NavRailLayoutMetrics(
        itemCount = 7,
        tileSizePx = 60f,
        verticalPaddingPx = 22f,
        itemSpacingPx = 43f
    )

    @Test
    fun shouldComputeExactSevenSlotCentersMatchingReferenceBar() {
        assertEquals(52f, metrics.centerYForIndex(0), 0.01f)
        assertEquals(155f, metrics.centerYForIndex(1), 0.01f)
        assertEquals(258f, metrics.centerYForIndex(2), 0.01f) // Vision (Eye)
        assertEquals(670f, metrics.centerYForIndex(6), 0.01f) // Nutrition (Apple)
    }

    @Test
    fun shouldTrackContinuousVerticalSlideAcrossIconsAndCommitOnRelease() {
        var state = NavRailGestureState(metrics = metrics)
        assertEquals(2, state.selectedIndex) // Starts on Vision

        state = state.onDown(xPx = 58f, yPx = metrics.centerYForIndex(0))
        assertTrue(state.isPressed)
        assertEquals(0, state.activeIndex)

        // Slide smoothly past Create [1], Vision [2], Workouts [3] down to Analytics [5]
        state = state.onMove(xPx = 58f, yPx = metrics.centerYForIndex(2))
        state = state.onMove(xPx = 58f, yPx = metrics.centerYForIndex(5))
        assertEquals(5, state.activeIndex)
        assertEquals(listOf(0, 2, 5), state.visitedIndices)

        state = state.onUp()
        assertFalse(state.isPressed)
        assertEquals(5, state.selectedIndex)
    }

    @Test
    fun shouldInterpolateFractionalIndexMidwayBetweenTiles() {
        val midBetweenVisionAndWorkouts =
            (metrics.centerYForIndex(2) + metrics.centerYForIndex(3)) * 0.5f
        val state = NavRailGestureState(metrics = metrics)
            .onDown(xPx = 58f, yPx = midBetweenVisionAndWorkouts)
        assertEquals(2.5f, state.fractionalIndex, 0.02f)
    }

    @Test
    fun shouldStretchDropletVerticallyWithSlideVelocity() {
        val sliding = NavRailGestureState(metrics = metrics)
            .onDown(xPx = 58f, yPx = metrics.centerYForIndex(1))
            .onMove(xPx = 58f, yPx = metrics.centerYForIndex(3))
        val stretch = sliding.dropletStretch
        assertTrue(stretch.scaleY > 1.05f)
        assertTrue(stretch.scaleX < 1.0f)
    }
}
