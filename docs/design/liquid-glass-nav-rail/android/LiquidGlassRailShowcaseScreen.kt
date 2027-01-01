package com.linkohh.dialerkeypad.rail

import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.togetherWith
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.tooling.preview.Preview
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.min
import androidx.compose.ui.unit.sp
import com.kyant.backdrop.backdrops.layerBackdrop
import com.kyant.backdrop.backdrops.rememberLayerBackdrop
import com.kyant.shapes.Capsule
import com.kyant.shapes.RoundedRectangle

private enum class RailDemoLayout(val label: String) {
    Showcase("Center Showcase"),
    DockedLeft("Docked Left Rail")
}

/**
 * Interactive playground showcasing the 7-icon Liquid Glass Vertical Navigation Bar
 * (`LiquidGlassNavRail`) over scrollable chromatic cards so both the frosted capsule bar
 * and the finger-sliding Liquid Glass droplet visibly refract live background elements.
 */
@Composable
fun LiquidGlassRailShowcaseScreen(modifier: Modifier = Modifier) {
    val sections = remember { NavRailSection.entries }
    var selectedIndex by remember { mutableIntStateOf(2) } // Vision (eye icon), matching the image
    var layoutMode by remember { mutableStateOf(RailDemoLayout.Showcase) }

    val sceneBackdrop = rememberLayerBackdrop()
    val railCompositeBackdrop = rememberLayerBackdrop()
    val activeSection = sections[selectedIndex]

    Box(modifier = modifier.fillMaxSize()) {
        // Layer 1 (`sceneBackdrop`): Colorful ambient sky/lilac/cyan scene + scrollable cards
        // positioned directly behind the floating Liquid Glass bar so refraction is vivid!
        Box(
            modifier = Modifier
                .fillMaxSize()
                .layerBackdrop(sceneBackdrop)
        ) {
            ChromaticRefractionScene()

            Column(
                modifier = Modifier
                    .fillMaxSize()
                    .statusBarsPadding()
                    .navigationBarsPadding()
            ) {
                TopModeHeader(
                    activeSection = activeSection,
                    layoutMode = layoutMode,
                    onToggleLayout = { layoutMode = it }
                )

                // Scrollable colorful backdrop cards passing behind the floating glass bar
                LazyColumn(
                    modifier = Modifier.fillMaxSize(),
                    contentPadding = PaddingValues(
                        start = if (layoutMode == RailDemoLayout.DockedLeft) 114.dp else 24.dp,
                        end = 24.dp,
                        top = 12.dp,
                        bottom = 48.dp
                    ),
                    verticalArrangement = Arrangement.spacedBy(18.dp)
                ) {
                    item {
                        ActiveSectionHeroCard(section = activeSection)
                    }
                    items(4) { cardIdx ->
                        RefractionTestStripeCard(
                            index = cardIdx,
                            section = activeSection
                        )
                    }
                }
            }
        }

        // Layer 2 & 3: The Floating 7-Icon Liquid Glass Vertical Navigation Bar!
        BoxWithConstraints(
            modifier = Modifier
                .fillMaxSize()
                .statusBarsPadding()
                .navigationBarsPadding()
                .padding(top = 74.dp, bottom = 16.dp)
        ) {
            // Adapt tileSize & spacing cleanly so all 7 icons fit any device screen height
            val targetTile = if (layoutMode == RailDemoLayout.Showcase) 54.dp else 46.dp
            val maxFitTile = ((maxHeight - 36.dp) / 9.4f).coerceAtLeast(38.dp)
            val resolvedTile = min(targetTile, maxFitTile)
            val resolvedSpacing = resolvedTile * 0.38f
            val resolvedVerticalPad = resolvedTile * 0.42f

            LiquidGlassNavRail(
                items = sections,
                selectedIndex = selectedIndex,
                onSelectIndex = { selectedIndex = it },
                sceneBackdrop = sceneBackdrop,
                railCompositeBackdrop = railCompositeBackdrop,
                tileSize = resolvedTile,
                itemSpacing = resolvedSpacing,
                verticalPadding = resolvedVerticalPad,
                modifier = if (layoutMode == RailDemoLayout.Showcase) {
                    Modifier.align(Alignment.Center)
                } else {
                    Modifier
                        .align(Alignment.CenterStart)
                        .padding(start = 14.dp)
                }
            )
        }
    }
}

@Composable
private fun TopModeHeader(
    activeSection: NavRailSection,
    layoutMode: RailDemoLayout,
    onToggleLayout: (RailDemoLayout) -> Unit
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = 20.dp, vertical = 10.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.SpaceBetween
    ) {
        AnimatedContent(
            targetState = activeSection,
            transitionSpec = { fadeIn() togetherWith fadeOut() },
            label = "sectionHeader"
        ) { section ->
            Column {
                Text(
                    text = section.title,
                    color = Color(0xFF39324B),
                    fontSize = 22.sp,
                    fontWeight = FontWeight.Bold
                )
                Text(
                    text = "Tap or slide along the Liquid Glass bar",
                    color = Color(0xFF6A637D),
                    fontSize = 12.5.sp
                )
            }
        }

        Row(
            modifier = Modifier
                .clip(Capsule())
                .background(Color.White.copy(alpha = 0.65f))
                .border(1.dp, Color.White.copy(alpha = 0.9f), Capsule())
                .padding(3.dp),
            horizontalArrangement = Arrangement.spacedBy(4.dp)
        ) {
            for (mode in RailDemoLayout.entries) {
                val active = mode == layoutMode
                Box(
                    modifier = Modifier
                        .clip(Capsule())
                        .background(
                            if (active) {
                                NavRailGlassTokens.ActiveSquircleBrush
                            } else {
                                Brush.horizontalGradient(listOf(Color.Transparent, Color.Transparent))
                            }
                        )
                        .clickable { onToggleLayout(mode) }
                        .padding(horizontal = 11.dp, vertical = 6.dp)
                ) {
                    Text(
                        text = if (mode == RailDemoLayout.Showcase) "Showcase" else "Left Rail",
                        color = if (active) Color.White else NavRailGlassTokens.SlateIconInk,
                        fontSize = 12.sp,
                        fontWeight = FontWeight.SemiBold
                    )
                }
            }
        }
    }
}

@Composable
private fun ActiveSectionHeroCard(section: NavRailSection) {
    val shape = RoundedRectangle(28.dp)
    Box(
        modifier = Modifier
            .fillMaxWidth()
            .shadow(12.dp, shape, ambientColor = NavRailGlassTokens.BottomVioletRim)
            .clip(shape)
            .background(
                Brush.linearGradient(
                    colors = listOf(
                        Color.White.copy(alpha = 0.72f),
                        Color(0xFFF5ECFE).copy(alpha = 0.78f)
                    )
                )
            )
            .border(1.2.dp, Color.White.copy(alpha = 0.9f), shape)
            .padding(22.dp)
    ) {
        Row(
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(16.dp)
        ) {
            Box(
                modifier = Modifier
                    .size(52.dp)
                    .clip(RoundedRectangle(16.dp))
                    .background(NavRailGlassTokens.ActiveSquircleBrush),
                contentAlignment = Alignment.Center
            ) {
                ReferenceNavRailIcon(
                    section = section,
                    tint = Color.White,
                    iconSize = 27.dp
                )
            }
            Column {
                Text(
                    text = section.title,
                    color = Color(0xFF39324B),
                    fontSize = 19.sp,
                    fontWeight = FontWeight.Bold
                )
                Spacer(modifier = Modifier.height(2.dp))
                Text(
                    text = section.subtitle,
                    color = Color(0xFF68607B),
                    fontSize = 14.sp
                )
            }
        }
    }
}

@Composable
private fun RefractionTestStripeCard(index: Int, section: NavRailSection) {
    val palettes = listOf(
        listOf(Color(0xFF7DD3FC), Color(0xFFC084FC), Color(0xFFF472B6)),
        listOf(Color(0xFFF9A8D4), Color(0xFFA78BFA), Color(0xFF67E8F9)),
        listOf(Color(0xFF6EE7B7), Color(0xFF60A5FA), Color(0xFFC084FC)),
        listOf(Color(0xFFFDBA74), Color(0xFFF472B6), Color(0xFFA855F7))
    )
    val colors = palettes[index % palettes.size]
    val shape = RoundedRectangle(26.dp)

    Column(
        modifier = Modifier
            .fillMaxWidth()
            .clip(shape)
            .background(Color.White.copy(alpha = 0.52f))
            .border(1.dp, Color.White.copy(alpha = 0.85f), shape)
            .padding(18.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        Text(
            text = "${section.title} • Optical Backdrop Layer ${index + 1}",
            color = Color(0xFF463C55),
            fontSize = 14.sp,
            fontWeight = FontWeight.SemiBold
        )
        // Vivid color ribbon behind the glass bar so lens refraction & chromatic aberration pop!
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .height(54.dp)
                .clip(RoundedRectangle(16.dp))
                .background(Brush.horizontalGradient(colors))
        )
    }
}

@Composable
private fun ChromaticRefractionScene() {
    Canvas(modifier = Modifier.fillMaxSize()) {
        // Exact sky-cyan -> frost-mist -> soft-lilac ambient field from the reference image
        drawRect(
            brush = Brush.linearGradient(
                colors = listOf(
                    Color(0xFFCEE8F0),
                    Color(0xFFE7EEF8),
                    Color(0xFFEDE4F8)
                ),
                start = Offset.Zero,
                end = Offset(size.width, size.height)
            )
        )

        drawCircle(
            brush = Brush.radialGradient(
                colors = listOf(Color(0xFF7CE2F7).copy(alpha = 0.45f), Color.Transparent),
                center = Offset(size.width * 0.16f, size.height * 0.25f),
                radius = size.minDimension * 0.55f
            ),
            radius = size.minDimension * 0.55f,
            center = Offset(size.width * 0.16f, size.height * 0.25f)
        )

        drawCircle(
            brush = Brush.radialGradient(
                colors = listOf(Color(0xFFE564F0).copy(alpha = 0.30f), Color.Transparent),
                center = Offset(size.width * 0.78f, size.height * 0.48f),
                radius = size.minDimension * 0.60f
            ),
            radius = size.minDimension * 0.60f,
            center = Offset(size.width * 0.78f, size.height * 0.48f)
        )

        drawCircle(
            brush = Brush.radialGradient(
                colors = listOf(Color(0xFF9E63F5).copy(alpha = 0.26f), Color.Transparent),
                center = Offset(size.width * 0.30f, size.height * 0.82f),
                radius = size.minDimension * 0.52f
            ),
            radius = size.minDimension * 0.52f,
            center = Offset(size.width * 0.30f, size.height * 0.82f)
        )
    }
}

@Preview(showBackground = true, widthDp = 412, heightDp = 892)
@Composable
fun LiquidGlassRailShowcasePreview() {
    LiquidGlassRailShowcaseScreen()
}
