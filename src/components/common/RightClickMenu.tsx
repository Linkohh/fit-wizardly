import type { ReactElement } from 'react';
import type { LucideIcon } from 'lucide-react';
import { ContextMenu, ContextMenuContent, ContextMenuItem, ContextMenuTrigger } from '@/components/ui/context-menu';

export interface MenuAction {
    label: string;
    icon: LucideIcon;
    run: () => void;
}

/** Finger presses already taken by a menu nearer the finger. */
const taken = new WeakSet<Event>();

/**
 * Right-click, two-finger tap, the menu key or a long press on `children` opens
 * the actions next to the pointer. The child has to pass on its ref and props.
 */
export function RightClickMenu({ actions, children }: { actions: MenuAction[]; children: ReactElement }) {
    return (
        <ContextMenu>
            <ContextMenuTrigger
                asChild
                // A long press bubbles, so every menu around this one would open as well.
                // The nearest takes it; Radix leaves a menu alone once its press is default-prevented.
                onPointerDown={(event) => {
                    if (event.pointerType === 'mouse') return;
                    if (taken.has(event.nativeEvent)) event.preventDefault();
                    else taken.add(event.nativeEvent);
                }}
            >
                {children}
            </ContextMenuTrigger>
            <ContextMenuContent className="w-60">
                {actions.map(({ label, icon: Icon, run }) => (
                    <ContextMenuItem key={label} onSelect={run} className="min-h-10 gap-2">
                        <Icon aria-hidden="true" className="h-4 w-4 text-muted-foreground" />
                        {label}
                    </ContextMenuItem>
                ))}
            </ContextMenuContent>
        </ContextMenu>
    );
}
