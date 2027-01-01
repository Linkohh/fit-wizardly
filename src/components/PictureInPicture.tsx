/**
 * Android: leaving the app while resting, or while a demonstration plays,
 * keeps it in a small floating window. The window shows this page, so a rest
 * is drawn as a countdown and a video is stretched over everything (index.css).
 */
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { Pip, type PipKind } from '@/lib/pip';
import { getNativePlatform } from '@/lib/platform';
import { usePipStore } from '@/stores/usePipStore';
import { usePlanStore } from '@/stores/planStore';

const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

export function PictureInPicture() {
    return getNativePlatform() === 'android' ? <AndroidPictureInPicture /> : null;
}

function AndroidPictureInPicture() {
    const { t } = useTranslation();
    const restEnd = usePlanStore((state) => state.activeWorkout?.restTimerEndTime ?? null);
    const videoPlaying = usePipStore((state) => state.videoPlaying);
    const [now, setNow] = useState(Date.now);
    // What the small window opened with; it keeps that until it closes.
    const [shown, setShown] = useState<PipKind>('none');

    const left = restEnd ? Math.max(0, Math.ceil((restEnd - now) / 1000)) : 0;
    const resting = restEnd !== null && restEnd > now;
    // A rest is timed, so it goes before a video.
    const kind: PipKind = resting ? 'rest' : videoPlaying ? 'video' : 'none';

    // Keep time while there is a rest to count down.
    useEffect(() => {
        setNow(Date.now());
        if (!restEnd) return;
        const timer = setInterval(() => setNow(Date.now()), 1000);
        return () => clearInterval(timer);
    }, [restEnd]);

    const skipLabel = t('pip.skip');
    const addLabel = t('pip.add30');
    useEffect(() => {
        void Pip.setContent({ kind, skipLabel, addLabel }).catch((error: unknown) =>
            console.error('[PictureInPicture] Could not update:', error),
        );
    }, [kind, skipLabel, addLabel]);

    useEffect(() => {
        const handles = [
            Pip.addListener('modeChanged', ({ active }) => {
                const resting = (usePlanStore.getState().activeWorkout?.restTimerEndTime ?? 0) > Date.now();
                setNow(Date.now());
                setShown(!active ? 'none' : resting ? 'rest' : usePipStore.getState().videoPlaying ? 'video' : 'none');
            }),
            Pip.addListener('action', ({ id }) => {
                const plan = usePlanStore.getState();
                if (id === 'skip') plan.cancelRestTimer();
                else plan.adjustRestTimer(30);
                setNow(Date.now());
            }),
        ];
        const listening = handles.map((handle) =>
            handle.catch((error: unknown) => {
                console.error('[PictureInPicture] Could not listen:', error);
                return null;
            }),
        );
        return () => listening.forEach((handle) => void handle.then((added) => added?.remove()));
    }, []);

    useEffect(() => {
        if (shown !== 'video') return;
        document.documentElement.classList.add('pip-video');
        return () => document.documentElement.classList.remove('pip-video');
    }, [shown]);

    if (shown !== 'rest') return null;
    return createPortal(
        <div
            data-testid="pip-rest"
            className="fixed inset-0 z-[300] flex flex-col items-center justify-center gap-1 bg-background text-foreground"
        >
            {resting ? (
                <>
                    <span className="text-[10vmin] uppercase tracking-widest text-muted-foreground">
                        {t('workout.rest_timer', 'Rest')}
                    </span>
                    <span className="font-display text-[34vmin] font-bold leading-none tabular-nums text-primary">
                        {clock(left)}
                    </span>
                </>
            ) : (
                <span className="font-display text-[16vmin] font-bold">{t('pip.rest_over')}</span>
            )}
        </div>,
        document.body,
    );
}
