"use client";

import * as SheetPrimitive from "@radix-ui/react-dialog";
import { cva, type VariantProps } from "class-variance-authority";
import { X, ChevronRight } from "lucide-react";
import * as React from "react";

import { cn } from "@/lib/utils";
import { useSheetSwipe, type SheetGestureMode } from "./useSheetSwipe";

const Sheet = SheetPrimitive.Root;
const SheetTrigger = SheetPrimitive.Trigger;
const SheetClose = SheetPrimitive.Close;
const SheetPortal = SheetPrimitive.Portal;

type SheetMotionPreset = "default" | "mobileDrawer";

// Enhanced overlay with animated blur
const SheetOverlay = React.forwardRef<
  React.ElementRef<typeof SheetPrimitive.Overlay>,
  React.ComponentPropsWithoutRef<typeof SheetPrimitive.Overlay> & {
    enableBlur?: boolean;
    motionPreset?: SheetMotionPreset;
  }
>(({ className, enableBlur = true, motionPreset = "default", ...props }, ref) => (
  <SheetPrimitive.Overlay
    className={cn(
      "fixed inset-0 z-50",
      enableBlur ? "backdrop-premium" : "bg-black/80",
      motionPreset === "mobileDrawer"
        ? "mobile-drawer-backdrop"
        : "data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0",
      className,
    )}
    {...props}
    ref={ref}
  />
));
SheetOverlay.displayName = SheetPrimitive.Overlay.displayName;

const sheetVariants = cva(
  "fixed z-50 gap-4 bg-background p-6 shadow-lg",
  {
    variants: {
      side: {
        top: "inset-x-0 top-0 border-b",
        bottom:
          "inset-x-0 bottom-0 border-t",
        left: "inset-y-0 left-0 h-full w-3/4 border-r sm:max-w-sm",
        right:
          "inset-y-0 right-0 h-full w-3/4 border-l sm:max-w-sm",
      },
      motionPreset: {
        default:
          "transition ease-in-out data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:duration-300 data-[state=open]:duration-500",
        mobileDrawer: "mobile-drawer-motion will-change-transform",
      },
    },
    compoundVariants: [
      {
        motionPreset: "default",
        side: "top",
        class: "data-[state=closed]:slide-out-to-top data-[state=open]:slide-in-from-top",
      },
      {
        motionPreset: "default",
        side: "bottom",
        class: "data-[state=closed]:slide-out-to-bottom data-[state=open]:slide-in-from-bottom",
      },
      {
        motionPreset: "default",
        side: "left",
        class: "data-[state=closed]:slide-out-to-left data-[state=open]:slide-in-from-left",
      },
      {
        motionPreset: "default",
        side: "right",
        class: "data-[state=closed]:slide-out-to-right data-[state=open]:slide-in-from-right",
      },
    ],
    defaultVariants: {
      side: "right",
      motionPreset: "default",
    },
  },
);

interface SheetContentProps
  extends React.ComponentPropsWithoutRef<typeof SheetPrimitive.Content>,
  VariantProps<typeof sheetVariants> {
  /** Enable glass morphism effect */
  glassEffect?: boolean;
  /** Enable swipe-to-close gesture (only for left/right sides) */
  enableGestures?: boolean;
  /** Enable backdrop blur effect */
  enableBlur?: boolean;
  /** Callback when sheet is closed via gesture */
  onGestureClose?: () => void;
  /** Show drag handle indicator */
  showDragHandle?: boolean;
  /** Show the built-in top-right close button */
  showCloseButton?: boolean;
  /** Additional classes for the built-in close button */
  closeButtonClassName?: string;
  /** Motion style for enter/exit animation */
  motionPreset?: SheetMotionPreset;
  /** Accessible dialog title */
  title?: string;
  /** Accessible dialog description */
  description?: string;
  /** Gesture region used for swipe-to-close */
  gestureMode?: SheetGestureMode;
}

const SheetContent = React.forwardRef<
  React.ElementRef<typeof SheetPrimitive.Content>,
  SheetContentProps
>(({
  side = "right",
  className,
  children,
  glassEffect = false,
  enableGestures = false,
  enableBlur = true,
  onGestureClose,
  showDragHandle = false,
  showCloseButton = true,
  closeButtonClassName,
  motionPreset = "default",
  title = "Sheet Content",
  description = "Sheet Description",
  gestureMode = "right-edge",
  ...props
}, ref) => {
  const { dragOffset, handlers, reset, style } = useSheetSwipe(
    enableGestures && side === "right" ? gestureMode : "none",
    onGestureClose,
  );
  const isDragging = dragOffset > 0;

  return (
    <SheetPortal>
      <SheetOverlay enableBlur={enableBlur} motionPreset={motionPreset} />
      <SheetPrimitive.Content
        ref={ref}
        onCloseAutoFocus={reset}
        className={cn(
          sheetVariants({ side, motionPreset }),
          glassEffect && "sheet-glass sheet-inner-glow",
          className
        )}
        style={style}
        data-gesture-dragging={isDragging ? "true" : undefined}
        {...handlers}
        {...props}
      >
        <SheetPrimitive.Title className="sr-only">{title}</SheetPrimitive.Title>
        <SheetPrimitive.Description className="sr-only">{description}</SheetPrimitive.Description>

        {/* Dynamic Glow and Chevron Swipe Affordance */}
        {enableGestures && side === "right" && (
          <>
            {/* Glowing Left Edge Border */}
            <div
              className="pointer-events-none absolute left-0 top-0 bottom-0 w-[4px] z-50 transition-all duration-150 rounded-l-[32px]"
              style={{
                background: 'linear-gradient(to bottom, #bd00ff, #ff83d3, #8ff5ff)',
                opacity: isDragging ? 0.95 : 0,
                boxShadow: isDragging
                  ? '0 0 20px 4px rgba(189, 0, 255, 0.65), 0 0 35px 8px rgba(255, 131, 211, 0.45)'
                  : 'none',
                transform: isDragging ? 'scaleX(1)' : 'scaleX(0)',
                transformOrigin: 'left center',
              }}
            />

            {/* Glowing Chevrons Overlay panel */}
            <div
              className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 flex items-center gap-2 z-40 bg-gradient-to-r from-purple-950/40 to-transparent pl-3 pr-8 py-4 rounded-r-2xl border-y border-r border-purple-500/20 backdrop-blur-md transition-all duration-300"
              style={{
                opacity: isDragging ? Math.min(dragOffset / 70, 0.95) : 0,
                transform: `translateY(-50%) translateX(${Math.max(0, dragOffset * 0.16 - 16)}px)`,
                boxShadow: '0 8px 32px -8px rgba(189, 0, 255, 0.3)',
              }}
            >
              <div className="flex items-center gap-1.5 text-primary text-xs font-semibold uppercase tracking-[0.22em] text-white">
                <span className="text-[10px] font-bold text-purple-300/90 tracking-[0.25em]">Dismiss</span>
                <div className="flex items-center -space-x-1 ml-0.5">
                  <ChevronRight className="h-4.5 w-4.5 text-purple-400 animate-bounce-right" style={{ animationDelay: '0ms' }} />
                  <ChevronRight className="h-4.5 w-4.5 text-pink-400 animate-bounce-right" style={{ animationDelay: '150ms' }} />
                  <ChevronRight className="h-4.5 w-4.5 text-cyan-400 animate-bounce-right" style={{ animationDelay: '300ms' }} />
                </div>
              </div>
            </div>
          </>
        )}

        {/* Drag Handle Indicator */}
        {showDragHandle && (side === "left" || side === "right") && (
          <div className="drag-handle absolute top-3 left-1/2 -translate-x-1/2 w-10 h-1 rounded-full animate-pulse" />
        )}

        {children}

        {showCloseButton ? (
          <SheetPrimitive.Close
            className={cn(
              "absolute right-4 top-4 z-20 flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full border border-transparent bg-transparent text-foreground/55 ring-offset-background transition-all duration-200 hover:bg-muted/35 hover:text-foreground active:scale-95 focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 disabled:pointer-events-none sm:right-5 sm:top-5",
              closeButtonClassName,
            )}
          >
            <X className="h-5 w-5" aria-hidden="true" />
            <span className="sr-only">Close menu</span>
          </SheetPrimitive.Close>
        ) : null}
      </SheetPrimitive.Content>
    </SheetPortal>
  );
});
SheetContent.displayName = SheetPrimitive.Content.displayName;

const SheetHeader = ({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) => (
  <div className={cn("flex flex-col space-y-2 text-center sm:text-left", className)} {...props} />
);
SheetHeader.displayName = "SheetHeader";

const SheetFooter = ({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) => (
  <div className={cn("flex flex-col-reverse sm:flex-row sm:justify-end sm:space-x-2", className)} {...props} />
);
SheetFooter.displayName = "SheetFooter";

const SheetTitle = React.forwardRef<
  React.ElementRef<typeof SheetPrimitive.Title>,
  React.ComponentPropsWithoutRef<typeof SheetPrimitive.Title>
>(({ className, ...props }, ref) => (
  <SheetPrimitive.Title ref={ref} className={cn("text-lg font-semibold text-foreground", className)} {...props} />
));
SheetTitle.displayName = SheetPrimitive.Title.displayName;

const SheetDescription = React.forwardRef<
  React.ElementRef<typeof SheetPrimitive.Description>,
  React.ComponentPropsWithoutRef<typeof SheetPrimitive.Description>
>(({ className, ...props }, ref) => (
  <SheetPrimitive.Description ref={ref} className={cn("text-sm text-muted-foreground", className)} {...props} />
));
SheetDescription.displayName = SheetPrimitive.Description.displayName;

export {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetOverlay,
  SheetPortal,
  SheetTitle,
  SheetTrigger,
};
