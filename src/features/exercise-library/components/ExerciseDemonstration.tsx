import { useEffect, useState, type ReactNode } from 'react';
import { useReducedMotion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { apiUrl } from '@/lib/apiBase';
import { demoMovement, demoSchema, type ExerciseDemo } from '@/lib/exerciseDemo';

async function fetchDemo(id: string, movement: string, signal: AbortSignal) {
  const response = await fetch(apiUrl(`/api/exercise-demo?id=${encodeURIComponent(id)}`), {
    signal,
  });
  if (response.status !== 200) return null;
  const parsed = demoSchema(movement).safeParse(await response.json());
  return parsed.success ? parsed.data : null;
}

function useDemo(id: string) {
  const [demo, setDemo] = useState<ExerciseDemo | null>(null);
  useEffect(() => {
    const movement = demoMovement(id);
    if (!movement) return;
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 6500);
    // The existing illustration remains usable during loading and network failures.
    void fetchDemo(id, movement, controller.signal)
      .then((result) => {
        if (!controller.signal.aborted) setDemo(result);
      })
      .catch(() => {
        if (!controller.signal.aborted) setDemo(null);
      })
      .finally(() => window.clearTimeout(timeout));
    return () => {
      controller.abort();
      window.clearTimeout(timeout);
    };
  }, [id]);
  return demo;
}

interface Props {
  id: string;
  name: string;
  children: ReactNode;
}

export function ExerciseDemonstration({ id, name, children }: Props) {
  const { t } = useTranslation();
  const reduced = useReducedMotion();
  const demo = useDemo(id);
  const [failed, setFailed] = useState<'clip' | 'frames' | null>(null);
  if (!demo || failed === 'frames') return children;
  const frames = demo.frames;
  if (failed === 'clip' && frames.length < 2) return children;
  return (
    <div className="flex h-full flex-col bg-black">
      {failed === 'clip' ? (
        <div className="grid min-h-0 flex-1 grid-cols-2">
          {[frames[0], frames[frames.length - 1]].map((frame, i) => (
            <img
              key={i}
              className="h-full min-h-0 w-full object-contain"
              src={frame.url}
              alt={name + ' · ' + t(i === 0 ? 'exerciseGuide.start' : 'exerciseGuide.peak')}
              onError={() => setFailed('frames')}
            />
          ))}
        </div>
      ) : (
        <video
          className="min-h-0 w-full flex-1 object-contain"
          src={demo.clip.url}
          poster={frames[0]?.url}
          aria-label={t('exerciseGuide.demo', { name })}
          controls
          muted
          playsInline
          loop
          autoPlay={reduced === false}
          onError={() => setFailed('clip')}
        />
      )}
      <details className="max-h-20 overflow-auto px-3 py-1 text-xs text-white/85">
        <summary className="cursor-pointer text-center">CrossFitOS · CC BY-SA 4.0</summary>
        {demo.attribution.text}{' '}
        <a
          className="underline"
          href={`https://crossfitos.com/exercises/${demo.id}`}
          target="_blank"
          rel="noreferrer"
        >
          CrossFitOS
        </a>
        {' · '}
        <a
          className="underline"
          href="https://creativecommons.org/licenses/by-sa/4.0/"
          target="_blank"
          rel="noreferrer"
        >
          CC BY-SA 4.0
        </a>
      </details>
    </div>
  );
}
