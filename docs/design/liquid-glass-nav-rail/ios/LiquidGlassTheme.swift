#if canImport(SwiftUI)
import SwiftUI

enum LiquidGlassPalette {
    // Sampled directly from the reference frosted glass bar image.
    static let bgSkyCyan = Color(red: 0.808, green: 0.910, blue: 0.941)     // #CEE8F0
    static let bgFrostMist = Color(red: 0.902, green: 0.925, blue: 0.969)   // #E6ECFA
    static let bgSoftLilac = Color(red: 0.925, green: 0.890, blue: 0.973)   // #ECE3F8

    static let slateInk = Color(red: 0.275, green: 0.235, blue: 0.333)      // #463C55
    static let mutedSlate = Color(red: 0.435, green: 0.400, blue: 0.506)    // #6F6681

    static let frostedTrayTint = Color(red: 0.945, green: 0.969, blue: 0.992)
    static let frostedTileTint = Color(red: 0.935, green: 0.953, blue: 0.985)
    static let bottomVioletRim = Color(red: 0.835, green: 0.686, blue: 0.973) // #D5AFF8

    static let activeRoseTop = Color(red: 0.945, green: 0.486, blue: 0.875)   // #F17CDF
    static let activeMagentaMid = Color(red: 0.882, green: 0.373, blue: 0.922)// #E15FEB
    static let activeVioletEnd = Color(red: 0.820, green: 0.255, blue: 0.961) // #D141F5

    static let indicatorViolet = Color(red: 0.627, green: 0.278, blue: 0.902) // #A047E6
    static let indicatorRose = Color(red: 0.925, green: 0.282, blue: 0.600)   // #EC4899

    static let callEmeraldTop = Color(red: 0.20, green: 0.83, blue: 0.53)
    static let callEmeraldBottom = Color(red: 0.06, green: 0.66, blue: 0.42)

    static var activeTileGradient: LinearGradient {
        LinearGradient(
            colors: [activeRoseTop, activeMagentaMid, activeVioletEnd],
            startPoint: .topLeading,
            endPoint: .bottomTrailing
        )
    }

    static var indicatorBarGradient: LinearGradient {
        LinearGradient(
            colors: [indicatorViolet, indicatorRose],
            startPoint: .top,
            endPoint: .bottom
        )
    }

    static var trayRimGradient: LinearGradient {
        LinearGradient(
            colors: [
                .white.opacity(0.95),
                .white.opacity(0.55),
                bottomVioletRim.opacity(0.85)
            ],
            startPoint: .top,
            endPoint: .bottom
        )
    }
}

struct AmbientLiquidBackdrop: View {
    var body: some View {
        GeometryReader { proxy in
            let w = proxy.size.width
            let h = proxy.size.height
            ZStack {
                LinearGradient(
                    colors: [
                        LiquidGlassPalette.bgSkyCyan,
                        LiquidGlassPalette.bgFrostMist,
                        LiquidGlassPalette.bgSoftLilac
                    ],
                    startPoint: .topLeading,
                    endPoint: .bottomTrailing
                )

                // Soft chromatic fields give Liquid Glass lenses vivid edges to refract.
                Circle()
                    .fill(Color(red: 0.56, green: 0.88, blue: 0.96).opacity(0.45))
                    .frame(width: 300, height: 300)
                    .blur(radius: 68)
                    .position(x: w * 0.12, y: h * 0.18)

                Circle()
                    .fill(LiquidGlassPalette.activeMagentaMid.opacity(0.28))
                    .frame(width: 320, height: 320)
                    .blur(radius: 78)
                    .position(x: w * 0.88, y: h * 0.44)

                Circle()
                    .fill(LiquidGlassPalette.indicatorViolet.opacity(0.24))
                    .frame(width: 280, height: 280)
                    .blur(radius: 72)
                    .position(x: w * 0.24, y: h * 0.82)
            }
            .frame(width: w, height: h)
            .clipped()
        }
        .ignoresSafeArea()
        .accessibilityHidden(true)
    }
}

/// Wraps cooperating glass surfaces in iOS 26+ `GlassEffectContainer` so nearby shapes
/// and the sliding Liquid Glass lens morph and pull toward one another seamlessly.
struct LiquidGlassGroup<Content: View>: View {
    let spacing: CGFloat
    @ViewBuilder let content: () -> Content

    var body: some View {
        if #available(iOS 26.0, macOS 26.0, *) {
            GlassEffectContainer(spacing: spacing) {
                content()
            }
        } else {
            content()
        }
    }
}

extension View {
    /// Applies Apple's native Liquid Glass material on iOS 26+ / macOS 26+ with the
    /// frosted iridescent rim from the reference bar, gracefully falling back on older OSes.
    @ViewBuilder
    func liquidGlassCard(
        cornerRadius: CGFloat,
        tint: Color? = nil,
        isInteractive: Bool = false,
        reduceTransparency: Bool = false
    ) -> some View {
        let shape = RoundedRectangle(cornerRadius: cornerRadius, style: .continuous)
        if reduceTransparency {
            self
                .background(LiquidGlassPalette.bgFrostMist, in: shape)
                .overlay {
                    shape.strokeBorder(LiquidGlassPalette.bottomVioletRim.opacity(0.6), lineWidth: 1)
                }
        } else if #available(iOS 26.0, macOS 26.0, *) {
            let baseGlass: Glass = isInteractive ? .regular.interactive() : .regular
            let tintedGlass: Glass = tint.map { baseGlass.tint($0) } ?? baseGlass
            self
                .glassEffect(tintedGlass, in: .rect(cornerRadius: cornerRadius, style: .continuous))
                .overlay {
                    shape.strokeBorder(LiquidGlassPalette.trayRimGradient, lineWidth: 1.1)
                }
        } else {
            self
                .background {
                    shape.fill(.ultraThinMaterial)
                    if let tint = tint {
                        shape.fill(tint)
                    }
                }
                .overlay {
                    shape.strokeBorder(LiquidGlassPalette.trayRimGradient, lineWidth: 1.1)
                }
        }
    }

    /// Associates a morphing identity inside a `GlassEffectContainer` on iOS 26+.
    @ViewBuilder
    func optionalGlassID<ID: Hashable & Sendable>(_ id: ID, in namespace: Namespace.ID) -> some View {
        if #available(iOS 26.0, macOS 26.0, *) {
            self
                .glassEffectID(id, in: namespace)
                .glassEffectTransition(.matchedGeometry)
        } else {
            self
        }
    }
}
#endif
