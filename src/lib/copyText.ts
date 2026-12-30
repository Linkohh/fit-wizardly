import { toast } from 'sonner';

/** Puts text on the clipboard and says whether it worked. */
export async function copyText(text: string, done: string, failed: string): Promise<void> {
    try {
        await navigator.clipboard.writeText(text);
        toast.success(done);
    } catch (error) {
        console.error('[Clipboard] Could not copy:', error);
        toast.error(failed);
    }
}
