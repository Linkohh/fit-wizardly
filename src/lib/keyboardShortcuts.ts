/** Let the shortcuts and the command list open each other. */
export const OPEN_COMMANDS_EVENT = 'fitwizard:open-commands';
export const OPEN_SHORTCUTS_EVENT = 'fitwizard:open-shortcuts';

/** The key names printed on this keyboard. */
export function modifierKeys(): { command: string; alt: string } {
    return /Mac|iPhone|iPad/.test(navigator.platform) ? { command: '⌘', alt: '⌥' } : { command: 'Ctrl', alt: 'Alt' };
}

/** A key press meant for a field, where shortcuts have to stay out of the way. */
export function isTypingTarget(target: EventTarget | null): boolean {
    return target instanceof Element && target.closest('input, textarea, select, [contenteditable="true"]') !== null;
}
