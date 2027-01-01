#if canImport(SwiftUI)
import SwiftUI

public enum NavRailSectionItem: Int, CaseIterable, Identifiable, Sendable {
    case home = 0
    case create
    case vision
    case workouts
    case history
    case analytics
    case nutrition

    public var id: Int { rawValue }

    public var title: String {
        switch self {
        case .home: return "Home"
        case .create: return "Quick Add"
        case .vision: return "Body Vision"
        case .workouts: return "Workouts"
        case .history: return "History"
        case .analytics: return "Analytics"
        case .nutrition: return "Nutrition"
        }
    }

    public var subtitle: String {
        switch self {
        case .home: return "Daily overview & readiness"
        case .create: return "Log workout, meal, or metric"
        case .vision: return "Visual posture & form preview"
        case .workouts: return "Strength & hypertrophy sessions"
        case .history: return "Past logs & personal records"
        case .analytics: return "Volume, recovery & trend charts"
        case .nutrition: return "Macros, hydration & meal targets"
        }
    }

    public var sfSymbol: String {
        switch self {
        case .home: return "house"
        case .create: return "plus.circle"
        case .vision: return "eye"
        case .workouts: return "dumbbell"
        case .history: return "clock.arrow.circlepath"
        case .analytics: return "chart.bar"
        case .nutrition: return "apple.logo"
        }
    }
}

public struct LiquidGlassRailShowcaseView: View {
    private enum LayoutMode: String, CaseIterable {
        case showcase = "Showcase"
        case leftRail = "Left Rail"
    }

    @State private var selectedSection: NavRailSectionItem = .vision
    @State private var layoutMode: LayoutMode = .showcase

    public init() {}

    public var body: some View {
        ZStack {
            AmbientLiquidBackdrop()

            VStack(spacing: 12) {
                headerRow
                    .padding(.horizontal, 20)
                    .padding(.top, 8)

                ScrollView {
                    VStack(spacing: 16) {
                        heroCard
                        ForEach(0..<4, id: \.self) { idx in
                            refractionStripeCard(index: idx)
                        }
                    }
                    .padding(.leading, layoutMode == .leftRail ? 116 : 22)
                    .padding(.trailing, 22)
                    .padding(.top, 10)
                    .padding(.bottom, 40)
                }
            }

            GeometryReader { proxy in
                let maxFitTile = max(38, (proxy.size.height - 96) / 9.4)
                let targetTile: CGFloat = layoutMode == .showcase ? 54 : 46
                let tileSize = min(targetTile, maxFitTile)

                LiquidGlassVerticalRail(
                    selected: $selectedSection,
                    tileSize: tileSize
                )
                .position(
                    x: layoutMode == .showcase ? proxy.size.width / 2 : (14 + tileSize * 0.94),
                    y: proxy.size.height / 2 + 24
                )
                .animation(.spring(response: 0.38, dampingFraction: 0.78), value: layoutMode)
            }
        }
        .environment(\.colorScheme, .light)
    }

    private var headerRow: some View {
        HStack {
            VStack(alignment: .leading, spacing: 2) {
                Text(selectedSection.title)
                    .font(.system(size: 22, weight: .bold, design: .rounded))
                    .foregroundStyle(LiquidGlassPalette.slateInk)
                Text("Tap or slide along the Liquid Glass bar")
                    .font(.system(size: 12.5, weight: .medium, design: .rounded))
                    .foregroundStyle(LiquidGlassPalette.mutedSlate)
            }
            Spacer()
            HStack(spacing: 4) {
                ForEach(LayoutMode.allCases, id: \.self) { mode in
                    let isSelected = mode == layoutMode
                    Button {
                        layoutMode = mode
                    } label: {
                        Text(mode.rawValue)
                            .font(.system(size: 12, weight: .semibold, design: .rounded))
                            .foregroundStyle(isSelected ? .white : LiquidGlassPalette.slateInk)
                            .padding(.horizontal, 11)
                            .padding(.vertical, 6)
                            .background {
                                if isSelected {
                                    Capsule().fill(LiquidGlassPalette.activeTileGradient)
                                }
                            }
                    }
                    .buttonStyle(.plain)
                }
            }
            .padding(3)
            .background(Capsule().fill(.white.opacity(0.68)))
            .overlay(Capsule().strokeBorder(.white.opacity(0.9), lineWidth: 1))
        }
    }

    private var heroCard: some View {
        HStack(spacing: 16) {
            ZStack {
                RoundedRectangle(cornerRadius: 16, style: .continuous)
                    .fill(LiquidGlassPalette.activeTileGradient)
                    .frame(width: 52, height: 52)
                Image(systemName: selectedSection.sfSymbol)
                    .font(.system(size: 22, weight: .semibold))
                    .foregroundStyle(.white)
            }
            VStack(alignment: .leading, spacing: 3) {
                Text(selectedSection.title)
                    .font(.system(size: 19, weight: .bold, design: .rounded))
                    .foregroundStyle(LiquidGlassPalette.slateInk)
                Text(selectedSection.subtitle)
                    .font(.system(size: 14, weight: .regular, design: .rounded))
                    .foregroundStyle(LiquidGlassPalette.mutedSlate)
            }
            Spacer()
        }
        .padding(20)
        .background(
            RoundedRectangle(cornerRadius: 26, style: .continuous)
                .fill(.white.opacity(0.72))
        )
        .overlay(
            RoundedRectangle(cornerRadius: 26, style: .continuous)
                .strokeBorder(.white.opacity(0.92), lineWidth: 1.1)
        )
    }

    private func refractionStripeCard(index: Int) -> some View {
        let gradients: [[Color]] = [
            [Color.cyan.opacity(0.75), Color.purple.opacity(0.75), Color.pink.opacity(0.80)],
            [Color.pink.opacity(0.70), Color.indigo.opacity(0.70), Color.teal.opacity(0.75)],
            [Color.mint.opacity(0.75), Color.blue.opacity(0.70), Color.purple.opacity(0.75)],
            [Color.orange.opacity(0.70), Color.pink.opacity(0.75), Color.purple.opacity(0.80)]
        ]
        return VStack(alignment: .leading, spacing: 10) {
            Text("\(selectedSection.title) • Optical Backdrop Layer \(index + 1)")
                .font(.system(size: 14, weight: .semibold, design: .rounded))
                .foregroundStyle(LiquidGlassPalette.slateInk)
            RoundedRectangle(cornerRadius: 16, style: .continuous)
                .fill(
                    LinearGradient(
                        colors: gradients[index % gradients.count],
                        startPoint: .leading,
                        endPoint: .trailing
                    )
                )
                .frame(height: 54)
        }
        .padding(18)
        .background(
            RoundedRectangle(cornerRadius: 24, style: .continuous)
                .fill(.white.opacity(0.54))
        )
        .overlay(
            RoundedRectangle(cornerRadius: 24, style: .continuous)
                .strokeBorder(.white.opacity(0.85), lineWidth: 1)
        )
    }
}

/// Reusable 7-icon Liquid Glass Vertical Navigation Bar matching the reference image.
public struct LiquidGlassVerticalRail: View {
    @Binding var selected: NavRailSectionItem
    var tileSize: CGFloat = 52

    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @Environment(\.accessibilityReduceTransparency) private var reduceTransparency
    @Namespace private var glassNamespace

    @State private var isSliding = false
    @State private var fingerY: CGFloat = 0
    @State private var velocityY: CGFloat = 0

    private var capsuleWidth: CGFloat { tileSize * 1.88 }
    private var spacing: CGFloat { tileSize * 0.38 }
    private var verticalPad: CGFloat { tileSize * 0.42 }
    private var itemPitch: CGFloat { tileSize + spacing }
    private var items: [NavRailSectionItem] { NavRailSectionItem.allCases }

    private var totalHeight: CGFloat {
        verticalPad * 2 + CGFloat(items.count) * tileSize + CGFloat(items.count - 1) * spacing
    }

    private func centerY(for index: Int) -> CGFloat {
        verticalPad + tileSize * 0.5 + CGFloat(index) * itemPitch
    }

    private var fractionalIndex: CGFloat {
        if isSliding {
            let clamped = min(max(fingerY, centerY(for: 0)), centerY(for: items.count - 1))
            return (clamped - centerY(for: 0)) / itemPitch
        }
        return CGFloat(selected.rawValue)
    }

    private var verticalStretch: CGFloat {
        guard isSliding, !reduceMotion else { return 1.0 }
        let speed = min(1.0, abs(velocityY) / 36.0)
        return 1.0 + speed * 0.26
    }

    public var body: some View {
        let cornerRadius = tileSize * 0.30
        let indicatorWidth = max(4.5, tileSize * 0.095)
        let indicatorHeight = tileSize * 0.88 * verticalStretch
        let indicatorGap = tileSize * 0.21
        let activeCenterY = centerY(for: 0) + fractionalIndex * itemPitch

        LiquidGlassGroup(spacing: 14) {
            ZStack(alignment: .topLeading) {
                // 1. Centered inactive squircle slots & content INSIDE the outer frosted capsule
                ZStack(alignment: .topLeading) {
                    ForEach(items) { item in
                        let cy = centerY(for: item.rawValue)
                        let proximity = max(0, 1 - abs(fractionalIndex - CGFloat(item.rawValue)))
                        RoundedRectangle(cornerRadius: cornerRadius, style: .continuous)
                            .fill(LiquidGlassPalette.frostedTileTint.opacity(0.65 * Double(1 - proximity * 0.7)))
                            .overlay {
                                RoundedRectangle(cornerRadius: cornerRadius, style: .continuous)
                                    .strokeBorder(.white.opacity(0.8 * Double(1 - proximity)), lineWidth: 1)
                            }
                            .frame(width: tileSize, height: tileSize)
                            .position(x: capsuleWidth / 2, y: cy)
                    }

                    // 2. Gliding Active Magenta-Violet Squircle
                    RoundedRectangle(cornerRadius: cornerRadius, style: .continuous)
                        .fill(LiquidGlassPalette.activeTileGradient)
                        .overlay {
                            RoundedRectangle(cornerRadius: cornerRadius, style: .continuous)
                                .strokeBorder(.white.opacity(0.68), lineWidth: 1)
                        }
                        .frame(width: tileSize, height: tileSize)
                        .scaleEffect(
                            x: isSliding ? 1 / sqrt(verticalStretch) : 1,
                            y: isSliding ? verticalStretch : 1
                        )
                        .shadow(color: LiquidGlassPalette.activeMagentaMid.opacity(0.42), radius: 14, y: 6)
                        .position(x: capsuleWidth / 2, y: activeCenterY)
                        .animation(.spring(response: 0.28, dampingFraction: 0.72), value: activeCenterY)

                    // 3. Gliding Left-Gutter Vertical Gradient Pill Indicator
                    Capsule()
                        .fill(LiquidGlassPalette.indicatorBarGradient)
                        .frame(width: indicatorWidth, height: indicatorHeight)
                        .shadow(color: LiquidGlassPalette.indicatorViolet.opacity(0.5), radius: 6, y: 2)
                        .position(
                            x: (capsuleWidth - tileSize) / 2 - indicatorGap - indicatorWidth / 2,
                            y: activeCenterY
                        )
                        .animation(.spring(response: 0.28, dampingFraction: 0.70), value: activeCenterY)

                    // 4. Crisp icons above the tiles
                    ForEach(items) { item in
                        let cy = centerY(for: item.rawValue)
                        let proximity = max(0, 1 - abs(fractionalIndex - CGFloat(item.rawValue)))
                        Image(systemName: item.sfSymbol)
                            .font(.system(size: tileSize * 0.42, weight: .medium))
                            .rotationEffect(item == .workouts ? .degrees(-45) : .zero)
                            .foregroundStyle(proximity > 0.55 ? Color.white : LiquidGlassPalette.slateInk)
                            .scaleEffect(1 + 0.08 * proximity)
                            .frame(width: tileSize, height: tileSize)
                            .position(x: capsuleWidth / 2, y: cy)
                    }
                }
                .frame(width: capsuleWidth, height: totalHeight)
                .liquidGlassCard(
                    cornerRadius: capsuleWidth / 2,
                    tint: LiquidGlassPalette.frostedTrayTint.opacity(0.46),
                    reduceTransparency: reduceTransparency
                )
                .shadow(color: LiquidGlassPalette.bottomVioletRim.opacity(0.32), radius: 20, y: 10)

                // 5. Live Finger-Tracking Refractive Liquid Glass Droplet Lens (iOS 26+ .glassEffect(.clear))
                if isSliding && !reduceTransparency {
                    railDropletLens
                        .optionalGlassID("railSlidingDroplet", in: glassNamespace)
                        .scaleEffect(x: 1 / sqrt(verticalStretch), y: verticalStretch)
                        .position(
                            x: capsuleWidth / 2,
                            y: min(max(fingerY, verticalPad + tileSize * 0.4), totalHeight - verticalPad - tileSize * 0.4)
                        )
                        .allowsHitTesting(false)
                }
            }
        }
        .frame(width: capsuleWidth, height: totalHeight)
        .contentShape(Rectangle())
        .gesture(
            DragGesture(minimumDistance: 0)
                .onChanged { value in
                    let dy = isSliding ? (value.location.y - fingerY) : 0
                    velocityY = velocityY * 0.45 + dy * 0.55
                    fingerY = value.location.y
                    if !isSliding {
                        withAnimation(.spring(response: 0.25, dampingFraction: 0.65)) {
                            isSliding = true
                        }
                    }
                    let rawIdx = Int(((value.location.y - centerY(for: 0)) / itemPitch).rounded())
                    let clampedIdx = min(max(0, rawIdx), items.count - 1)
                    if let target = NavRailSectionItem(rawValue: clampedIdx), target != selected {
                        selected = target
                    }
                }
                .onEnded { value in
                    let rawIdx = Int(((value.location.y - centerY(for: 0)) / itemPitch).rounded())
                    let clampedIdx = min(max(0, rawIdx), items.count - 1)
                    if let target = NavRailSectionItem(rawValue: clampedIdx) {
                        selected = target
                    }
                    withAnimation(.spring(response: 0.30, dampingFraction: 0.72)) {
                        isSliding = false
                        velocityY = 0
                    }
                }
        )
        .sensoryFeedback(.selection, trigger: selected)
    }

    @ViewBuilder
    private var railDropletLens: some View {
        let w = tileSize * 1.48
        let h = tileSize * 1.34
        let r = h * 0.42
        let shape = RoundedRectangle(cornerRadius: r, style: .continuous)
        if #available(iOS 26.0, macOS 26.0, *) {
            Color.clear
                .frame(width: w, height: h)
                .glassEffect(
                    .clear
                        .tint(LiquidGlassPalette.activeRoseTop.opacity(0.16))
                        .interactive(),
                    in: .rect(cornerRadius: r, style: .continuous)
                )
                .overlay {
                    shape.strokeBorder(
                        LinearGradient(
                            colors: [
                                .white.opacity(0.95),
                                LiquidGlassPalette.activeRoseTop.opacity(0.6),
                                LiquidGlassPalette.bottomVioletRim.opacity(0.9)
                            ],
                            startPoint: .topLeading,
                            endPoint: .bottomTrailing
                        ),
                        lineWidth: 1.5
                    )
                }
                .shadow(color: LiquidGlassPalette.activeMagentaMid.opacity(0.32), radius: 14, y: 6)
        } else {
            shape
                .fill(.ultraThinMaterial)
                .frame(width: w, height: h)
                .overlay { shape.strokeBorder(.white.opacity(0.9), lineWidth: 1.5) }
        }
    }
}

#Preview("7-Icon Liquid Glass Bar") {
    LiquidGlassRailShowcaseView()
}
#endif
