import { render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/** Check-ins and measurements are filed by the user's calendar day, not the UTC day. */
const cases = [
    { zone: 'America/New_York', instant: '2026-12-15T00:30:00Z', localDay: '2026-12-14' },
    { zone: 'Asia/Tokyo', instant: '2026-12-14T23:30:00Z', localDay: '2026-12-15' },
];
const metrics = { sleepQuality: 4, muscleSoreness: 2, energyLevel: 4, stressLevel: 2 } as const;

describe.each(cases)('"today" in $zone', ({ zone, instant, localDay }) => {
    beforeEach(() => {
        vi.stubEnv('TZ', zone);
        vi.useFakeTimers({ toFake: ['Date'] });
        vi.setSystemTime(new Date(instant));
        window.localStorage.clear();
        vi.resetModules();
    });

    afterEach(() => {
        vi.useRealTimers();
        vi.unstubAllEnvs();
    });

    it('files a readiness check-in under the local day', async () => {
        const { useReadinessStore } = await import('@/stores/readinessStore');

        expect(useReadinessStore.getState().logReadiness(metrics).date).toBe(localDay);
        expect(useReadinessStore.getState().hasLoggedToday()).toBe(true);
        expect(useReadinessStore.getState().getTodayLog()?.date).toBe(localDay);
    });

    it('starts a new measurement on the local day', async () => {
        const { BodyTracker } = await import('@/components/measurements/BodyTracker');

        const { container } = render(<BodyTracker />);

        expect(container.querySelector<HTMLInputElement>('input[type="date"]')?.value).toBe(localDay);
    });
});
