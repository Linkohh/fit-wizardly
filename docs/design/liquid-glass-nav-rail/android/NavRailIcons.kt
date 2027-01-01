package com.linkohh.dialerkeypad.rail

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.layout.size
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.rotate
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp

/**
 * Custom rounded-stroke vector icons matching the 7 line-art icons in the reference bar image:
 * 1. Home (house with door)
 * 2. Create (circle with +)
 * 3. Vision (eye outline + pupil circle)
 * 4. Workouts (45° angled dumbbell)
 * 5. History (counter-clockwise arrow arc + clock hands)
 * 6. Analytics (L-axis + 3 vertical bars: short, tall, medium)
 * 7. Nutrition (apple silhouette + curved stem)
 */
@Composable
fun ReferenceNavRailIcon(
    section: NavRailSection,
    tint: Color,
    iconSize: Dp = 26.dp,
    modifier: Modifier = Modifier
) {
    Canvas(modifier = modifier.size(iconSize)) {
        val strokeWidth = size.minDimension * 0.082f
        val stroke = Stroke(
            width = strokeWidth,
            cap = StrokeCap.Round,
            join = StrokeJoin.Round
        )
        when (section) {
            NavRailSection.Home -> drawHomeIcon(tint, stroke)
            NavRailSection.Create -> drawPlusCircleIcon(tint, stroke)
            NavRailSection.Vision -> drawEyeIcon(tint, stroke)
            NavRailSection.Workouts -> drawDumbbellIcon(tint, stroke)
            NavRailSection.History -> drawHistoryClockIcon(tint, stroke)
            NavRailSection.Analytics -> drawBarChartIcon(tint, stroke, strokeWidth)
            NavRailSection.Nutrition -> drawAppleIcon(tint, stroke)
        }
    }
}

private fun DrawScope.drawHomeIcon(color: Color, stroke: Stroke) {
    val w = size.width
    val h = size.height
    val house = Path().apply {
        moveTo(w * 0.16f, h * 0.44f)
        lineTo(w * 0.50f, h * 0.14f)
        lineTo(w * 0.84f, h * 0.44f)
        lineTo(w * 0.84f, h * 0.84f)
        quadraticTo(w * 0.84f, h * 0.88f, w * 0.78f, h * 0.88f)
        lineTo(w * 0.22f, h * 0.88f)
        quadraticTo(w * 0.16f, h * 0.88f, w * 0.16f, h * 0.84f)
        close()
    }
    drawPath(house, color = color, style = stroke)

    val door = Path().apply {
        moveTo(w * 0.40f, h * 0.88f)
        lineTo(w * 0.40f, h * 0.58f)
        quadraticTo(w * 0.40f, h * 0.53f, w * 0.45f, h * 0.53f)
        lineTo(w * 0.55f, h * 0.53f)
        quadraticTo(w * 0.60f, h * 0.53f, w * 0.60f, h * 0.58f)
        lineTo(w * 0.60f, h * 0.88f)
    }
    drawPath(door, color = color, style = stroke)
}

private fun DrawScope.drawPlusCircleIcon(color: Color, stroke: Stroke) {
    val r = size.minDimension * 0.39f
    val c = center
    drawCircle(color = color, radius = r, center = c, style = stroke)
    val arm = size.minDimension * 0.16f
    drawLine(color, Offset(c.x - arm, c.y), Offset(c.x + arm, c.y), strokeWidth = stroke.width, cap = StrokeCap.Round)
    drawLine(color, Offset(c.x, c.y - arm), Offset(c.x, c.y + arm), strokeWidth = stroke.width, cap = StrokeCap.Round)
}

private fun DrawScope.drawEyeIcon(color: Color, stroke: Stroke) {
    val w = size.width
    val h = size.height
    val eye = Path().apply {
        moveTo(w * 0.10f, h * 0.50f)
        cubicTo(w * 0.26f, h * 0.22f, w * 0.74f, h * 0.22f, w * 0.90f, h * 0.50f)
        cubicTo(w * 0.74f, h * 0.78f, w * 0.26f, h * 0.78f, w * 0.10f, h * 0.50f)
        close()
    }
    drawPath(eye, color = color, style = stroke)
    drawCircle(
        color = color,
        radius = size.minDimension * 0.12f,
        center = center,
        style = stroke
    )
}

private fun DrawScope.drawDumbbellIcon(color: Color, stroke: Stroke) {
    val w = size.width
    val h = size.height
    rotate(degrees = -45f, pivot = center) {
        // Center bar + outer stub ends
        drawLine(color, Offset(w * 0.33f, h * 0.50f), Offset(w * 0.67f, h * 0.50f), stroke.width, StrokeCap.Round)
        drawLine(color, Offset(w * 0.09f, h * 0.50f), Offset(w * 0.16f, h * 0.50f), stroke.width, StrokeCap.Round)
        drawLine(color, Offset(w * 0.84f, h * 0.50f), Offset(w * 0.91f, h * 0.50f), stroke.width, StrokeCap.Round)

        // Left inner & outer plates
        val plateRadius = CornerRadius(w * 0.04f, w * 0.04f)
        drawRoundRect(
            color = color,
            topLeft = Offset(w * 0.24f, h * 0.27f),
            size = Size(w * 0.09f, h * 0.46f),
            cornerRadius = plateRadius,
            style = stroke
        )
        drawRoundRect(
            color = color,
            topLeft = Offset(w * 0.15f, h * 0.34f),
            size = Size(w * 0.09f, h * 0.32f),
            cornerRadius = plateRadius,
            style = stroke
        )

        // Right inner & outer plates
        drawRoundRect(
            color = color,
            topLeft = Offset(w * 0.67f, h * 0.27f),
            size = Size(w * 0.09f, h * 0.46f),
            cornerRadius = plateRadius,
            style = stroke
        )
        drawRoundRect(
            color = color,
            topLeft = Offset(w * 0.76f, h * 0.34f),
            size = Size(w * 0.09f, h * 0.32f),
            cornerRadius = plateRadius,
            style = stroke
        )
    }
}

private fun DrawScope.drawHistoryClockIcon(color: Color, stroke: Stroke) {
    val w = size.width
    val h = size.height
    val r = size.minDimension * 0.37f
    val arcRect = Rect(center.x - r, center.y - r, center.x + r, center.y + r)
    val arcPath = Path().apply {
        addArc(arcRect, startAngleDegrees = -145f, sweepAngleDegrees = 305f)
    }
    drawPath(arcPath, color = color, style = stroke)

    // Counter-clockwise arrowhead at top-left
    val arrow = Path().apply {
        moveTo(w * 0.16f, h * 0.17f)
        lineTo(w * 0.16f, h * 0.34f)
        lineTo(w * 0.33f, h * 0.34f)
    }
    drawPath(arrow, color = color, style = stroke)

    // Clock hands
    val hand = Path().apply {
        moveTo(center.x, center.y - r * 0.52f)
        lineTo(center.x, center.y)
        lineTo(center.x + r * 0.44f, center.y + r * 0.22f)
    }
    drawPath(hand, color = color, style = stroke)
}

private fun DrawScope.drawBarChartIcon(color: Color, stroke: Stroke, strokeWidth: Float) {
    val w = size.width
    val h = size.height
    val axis = Path().apply {
        moveTo(w * 0.18f, h * 0.18f)
        lineTo(w * 0.18f, h * 0.82f)
        lineTo(w * 0.84f, h * 0.82f)
    }
    drawPath(axis, color = color, style = stroke)

    // Three bars: short, tall, medium (matching the reference bar image)
    drawLine(color, Offset(w * 0.36f, h * 0.70f), Offset(w * 0.36f, h * 0.58f), strokeWidth, StrokeCap.Round)
    drawLine(color, Offset(w * 0.54f, h * 0.70f), Offset(w * 0.54f, h * 0.30f), strokeWidth, StrokeCap.Round)
    drawLine(color, Offset(w * 0.72f, h * 0.70f), Offset(w * 0.72f, h * 0.42f), strokeWidth, StrokeCap.Round)
}

private fun DrawScope.drawAppleIcon(color: Color, stroke: Stroke) {
    val w = size.width
    val h = size.height
    val apple = Path().apply {
        moveTo(w * 0.50f, h * 0.33f)
        cubicTo(w * 0.40f, h * 0.27f, w * 0.20f, h * 0.30f, w * 0.20f, h * 0.52f)
        cubicTo(w * 0.20f, h * 0.74f, w * 0.34f, h * 0.88f, w * 0.44f, h * 0.88f)
        cubicTo(w * 0.47f, h * 0.88f, w * 0.48f, h * 0.86f, w * 0.50f, h * 0.86f)
        cubicTo(w * 0.52f, h * 0.86f, w * 0.53f, h * 0.88f, w * 0.56f, h * 0.88f)
        cubicTo(w * 0.66f, h * 0.88f, w * 0.80f, h * 0.74f, w * 0.80f, h * 0.52f)
        cubicTo(w * 0.80f, h * 0.30f, w * 0.60f, h * 0.27f, w * 0.50f, h * 0.33f)
        close()
    }
    drawPath(apple, color = color, style = stroke)

    val stem = Path().apply {
        moveTo(w * 0.50f, h * 0.31f)
        quadraticTo(w * 0.51f, h * 0.18f, w * 0.60f, h * 0.14f)
    }
    drawPath(stem, color = color, style = stroke)
}
