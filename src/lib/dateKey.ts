import { format } from 'date-fns';

/** A YYYY-MM-DD key for the user's calendar day. `toISOString()` would give the UTC day. */
export function localDateKey(date: Date = new Date()): string {
    return format(date, 'yyyy-MM-dd');
}
