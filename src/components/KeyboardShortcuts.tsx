/**
 * App-wide keys for a hardware keyboard: the same on the web and on Android.
 * Ctrl or Cmd+K lives in CommandPalette.
 */
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { buildMobileNavItems } from '@/components/header/mobile-drawer-model';
import { canOpenWindows, openNewWindow } from '@/lib/desktop';
import { isFeatureEnabled } from '@/lib/featureFlags';
import { isTypingTarget, modifierKeys, OPEN_COMMANDS_EVENT, OPEN_SHORTCUTS_EVENT } from '@/lib/keyboardShortcuts';
import { useAuthStore } from '@/stores/authStore';
import { useTrainerStore } from '@/stores/trainerStore';

export function KeyboardShortcuts() {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const [open, setOpen] = useState(false);
    const isTrainerMode = useTrainerStore((state) => state.isTrainerMode);
    const isTrainerAuthorized = useAuthStore((state) => !state.user || state.profile?.is_trainer === true);
    // Numbered in the order of the menu and the rail.
    const sections = buildMobileNavItems({
        isTrainerMode: isFeatureEnabled('coach') && isTrainerAuthorized && isTrainerMode,
        t: (key, fallback) => t(key, fallback ?? key),
    }).slice(0, 9);

    useEffect(() => {
        const onKey = (event: KeyboardEvent) => {
            // Ctrl or Cmd+N opens a second window where the app can have one.
            if ((event.ctrlKey || event.metaKey) && !event.altKey && !event.shiftKey && event.key === 'n' && canOpenWindows()) {
                event.preventDefault();
                openNewWindow();
                return;
            }
            if (event.defaultPrevented || event.ctrlKey || event.metaKey) return;
            // A search field takes the focus when its screen opens; Alt+number still works from there.
            const inSearch =
                event.target instanceof Element && event.target.matches('input[type="search"], input[data-page-search]');
            if (isTypingTarget(event.target) && !(event.altKey && inSearch)) return;
            const dialog = document.querySelector('[role="dialog"], [role="alertdialog"]');

            if (event.altKey) {
                // By key position: Alt+digit types other characters on some layouts.
                const digit = /^Digit([1-9])$/.exec(event.code)?.[1];
                const section = digit ? sections[Number(digit) - 1] : undefined;
                if (!section || dialog) return;
                event.preventDefault();
                navigate(section.path);
            } else if (event.key === '/') {
                event.preventDefault();
                const field = (dialog ?? document).querySelector<HTMLInputElement>(
                    'input[type="search"], input[data-page-search]',
                );
                if (field) field.focus();
                else if (!dialog) window.dispatchEvent(new Event(OPEN_COMMANDS_EVENT));
            } else if (event.key === '?' && !dialog) {
                event.preventDefault();
                setOpen(true);
            }
        };
        const show = () => setOpen(true);
        window.addEventListener('keydown', onKey);
        window.addEventListener(OPEN_SHORTCUTS_EVENT, show);
        return () => {
            window.removeEventListener('keydown', onKey);
            window.removeEventListener(OPEN_SHORTCUTS_EVENT, show);
        };
    });

    const { command, alt } = modifierKeys();
    const rows: Array<[keys: string[], action: string]> = [
        [[command, 'K'], t('shortcuts.commands', 'Search and commands')],
        ...(canOpenWindows() ? ([[[command, 'N'], t('nav.new_window', 'New window')]] as Array<[string[], string]>) : []),
        [['/'], t('shortcuts.search', 'Search this screen')],
        ...sections.map((section, index): [string[], string] => [[alt, String(index + 1)], section.label]),
        [['Space'], t('shortcuts.play', 'Play or pause a demonstration')],
        [['Esc'], t('shortcuts.escape', 'Close, or clear a search')],
        [['?'], t('shortcuts.show', 'Show this list')],
    ];

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogContent className="max-h-[85dvh] max-w-md overflow-y-auto" aria-describedby={undefined}>
                <DialogHeader>
                    <DialogTitle>{t('shortcuts.title', 'Keyboard shortcuts')}</DialogTitle>
                </DialogHeader>
                <dl className="divide-y divide-border/50">
                    {rows.map(([keys, action]) => (
                        <div key={keys.join()} className="flex items-center justify-between gap-4 py-2">
                            <dt className="text-sm">{action}</dt>
                            <dd className="flex gap-1">
                                {keys.map((key) => (
                                    <kbd
                                        key={key}
                                        className="min-w-7 rounded-md border border-border bg-muted px-2 py-0.5 text-center text-xs text-muted-foreground"
                                    >
                                        {key}
                                    </kbd>
                                ))}
                            </dd>
                        </div>
                    ))}
                </dl>
            </DialogContent>
        </Dialog>
    );
}
