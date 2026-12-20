import { RotateCcw } from 'lucide-react';
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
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
  const [demo, setDemo] = useState<ExerciseDemo | null>();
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
  mediaClassName?: string;
}

const control =
  'min-h-11 rounded-lg px-3 text-sm text-white hover:bg-white/10 focus-visible:outline focus-visible:outline-violet-300 aria-pressed:bg-violet-400/25 aria-pressed:text-violet-100';

type MediaProps = { demo: ExerciseDemo; name: string; onFailure: () => void };

function PoseViewer({ demo, name, onFailure }: MediaProps) {
  const { t } = useTranslation();
  const [angle, setAngle] = useState(1);
  const labels = ['left', 'center', 'right'].map((key) => t('exerciseGuide.' + key));
  return (
    <>
      <img
        className="min-h-0 w-full flex-1 object-contain"
        alt={name + ' · ' + labels[angle]}
        key={angle}
        src={demo.frames[angle].url}
        onError={onFailure}
      />
      <div role="group" aria-label={t('exerciseGuide.angle')} className="flex justify-center gap-1">
        {labels.map((label, i) => (
          <button
            type="button"
            key={i}
            className={control}
            aria-pressed={angle === i}
            onClick={() => setAngle(i)}
          >
            {label}
          </button>
        ))}
      </div>
    </>
  );
}

function ClipViewer({
  demo,
  name,
  onFailure,
}: MediaProps & { demo: Extract<ExerciseDemo, { motion: 'rep' }> }) {
  const { t } = useTranslation();
  const reduced = useReducedMotion();
  const player = useRef<HTMLVideoElement>(null);
  const [failed, setFailed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [inspect, setInspect] = useState(false);
  const [speed, setSpeed] = useState(1);
  const frames = demo.frames;
  const showFrames = failed || inspect;
  function replay() {
    const video = player.current;
    if (!video) return;
    video.currentTime = 0;
    void video.play().catch(() => {
      if (video.error) setFailed(true);
    });
  }
  return (
    <>
      {showFrames ? (
        <div className="grid min-h-0 flex-1 grid-cols-2">
          {[frames[0], frames[frames.length - 1]].map((frame, i) => (
            <figure key={i} className="flex min-h-0 flex-col text-center text-sm text-white">
              <img
                className="min-h-0 w-full flex-1 object-contain"
                src={frame.url}
                alt={name + ' · ' + t(i === 0 ? 'exerciseGuide.start' : 'exerciseGuide.peak')}
                onError={() => (failed ? onFailure() : setInspect(false))}
              />
              <figcaption>{t(i === 0 ? 'exerciseGuide.start' : 'exerciseGuide.peak')}</figcaption>
            </figure>
          ))}
        </div>
      ) : (
        <div className="relative min-h-0 flex-1">
          <video
            ref={player}
            className="h-full w-full object-contain"
            src={demo.clip.url}
            poster={frames[0]?.url}
            aria-label={t('exerciseGuide.demo', { name })}
            controls
            muted
            playsInline
            loop
            autoPlay={reduced === false}
            onLoadStart={() => setLoading(true)}
            onLoadedData={() => setLoading(false)}
            onPlaying={() => setLoading(false)}
            onLoadedMetadata={(e) => {
              if (e.currentTarget.preload === 'metadata') setLoading(false);
              e.currentTarget.playbackRate = speed;
            }}
            onError={() => (frames.length >= 2 ? setFailed(true) : onFailure())}
          />
          {loading && (
            <span
              role="status"
              className="pointer-events-none absolute inset-x-0 top-1/3 mx-auto w-fit rounded-full bg-black/75 px-3 py-1 text-sm text-white"
            >
              {t('common.loading')}
            </span>
          )}
        </div>
      )}
      {!failed && (
        <div className="flex items-center justify-center gap-1">
          {!inspect && (
            <>
              <button
                className={control}
                type="button"
                aria-label={t('exerciseGuide.replay')}
                onClick={replay}
              >
                <RotateCcw size={16} />
              </button>
              <select
                aria-label={t('exerciseGuide.speed')}
                className={control + ' bg-black'}
                value={speed}
                onChange={(e) => {
                  const rate = Number(e.target.value);
                  setSpeed(rate);
                  if (player.current) player.current.playbackRate = rate;
                }}
              >
                {[0.5, 0.75, 1].map((rate) => (
                  <option key={rate} value={rate}>
                    {rate}×
                  </option>
                ))}
              </select>
            </>
          )}
          {frames.length >= 2 && (
            <button type="button" className={control} onClick={() => setInspect(!inspect)}>
              {t(inspect ? 'exerciseGuide.video' : 'exerciseGuide.positions')}
            </button>
          )}
        </div>
      )}
    </>
  );
}

export function ExerciseDemonstration(props: Props) {
  if (!demoMovement(props.id)) return <div className={props.mediaClassName}>{props.children}</div>;
  return <DemoRequest key={props.id} {...props} />;
}

function DemoRequest(props: Props) {
  const { t } = useTranslation();
  const noticeId = useId();
  const [requested, setRequested] = useState(false);
  if (requested) return <RequestedDemo {...props} />;
  return (
    <>
      <div className={props.mediaClassName}>{props.children}</div>
      <div className="flex flex-wrap items-center gap-3 border-b border-white/10 px-4 py-3">
        <p id={noticeId} className="min-w-40 flex-1 text-xs leading-relaxed text-white/80">
          {t('exerciseGuide.demoNotice')}
        </p>
        <button
          type="button"
          className="min-h-11 rounded-lg bg-violet-400/20 px-4 text-sm font-semibold text-white focus-visible:outline focus-visible:outline-violet-300"
          aria-describedby={noticeId}
          onClick={() => setRequested(true)}
        >
          {t('exerciseGuide.loadDemo')}
        </button>
      </div>
    </>
  );
}

function RequestedDemo({ id, name, children, mediaClassName }: Props) {
  const { t } = useTranslation();
  const demo = useDemo(id);
  const [failed, setFailed] = useState(false);
  if (!demo || failed) {
    return (
      <>
        <div className={mediaClassName}>{children}</div>
        <p role="status" className="px-4 pt-3 text-sm text-white/80">
          {t(demo === undefined ? 'common.loading' : 'exerciseGuide.demoUnavailable')}
        </p>
      </>
    );
  }
  const onFailure = () => setFailed(true);
  return (
    <div className={mediaClassName}>
      <div className="flex h-full flex-col bg-black">
        {demo.motion === 'still' ? (
          <PoseViewer demo={demo} name={name} onFailure={onFailure} />
        ) : (
          <ClipViewer demo={demo} name={name} onFailure={onFailure} />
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
    </div>
  );
}
