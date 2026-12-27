import { Play, RotateCcw } from 'lucide-react';
import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useReducedMotion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { demoMovement, demoSchema, type ExerciseDemo } from '@/lib/exerciseDemo';
import { catalogVideoFor } from '../catalogVideos';
import { useDemoRequest } from '../useDemoRequest';
import { DemoFinder, demoButton, type SelectedDemo } from './DemoFinder';

interface Props {
  infoTarget: HTMLDivElement | null;
  id: string;
  name: string;
  searchName?: string;
  guide?: ReactNode;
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
}: Omit<MediaProps, 'demo'> & { demo: { clip: { url: string }; frames: { url: string }[] } }) {
  const { t } = useTranslation();
  const reduced = useReducedMotion();
  const player = useRef<HTMLVideoElement>(null);
  const [failed, setFailed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [inspect, setInspect] = useState(false);
  const [speed, setSpeed] = useState(1);
  const frames = demo.frames;
  const showFrames = failed || inspect;
  function handleError() {
    if (frames.length >= 2) setFailed(true);
    else onFailure();
  }
  useEffect(() => {
    if (!loading || showFrames) return;
    const timer = window.setTimeout(() => {
      if (frames.length >= 2) setFailed(true);
      else onFailure();
    }, 20_000);
    return () => window.clearTimeout(timer);
  }, [loading, showFrames, frames.length, onFailure]);
  function replay() {
    const video = player.current;
    if (!video) return;
    video.currentTime = 0;
    void video.play().catch(() => {
      if (video.error) handleError();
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
            onError={handleError}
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
  const { t } = useTranslation();
  const noticeId = useId();
  const movement = demoMovement(props.id);
  const catalogVideo = !movement && catalogVideoFor(props.id);
  const notice = catalogVideo ? 'exerciseGuide.wgerDemoNotice' : 'exerciseGuide.findDemo';
  return (
    <>
      {props.infoTarget &&
        createPortal(
          <p id={noticeId}>{t(movement ? 'exerciseGuide.demoNotice' : notice)}</p>,
          props.infoTarget
        )}
      <DemoRequest key={props.id} {...props} noticeId={noticeId} movement={movement} />
    </>
  );
}

function CatalogVideo({ id, name, mediaClassName, children, infoTarget }: Props) {
  const { t } = useTranslation();
  const [failed, setFailed] = useState(false);
  const credit = catalogVideoFor(id);
  if (!credit || failed) {
    return (
      <>
        <div className={mediaClassName}>{children}</div>
        <div className="flex items-center gap-2 px-4 py-3 text-sm text-foreground/80">
          <p role="status">{t('exerciseGuide.demoUnavailable')}</p>
          <button type="button" className={demoButton} onClick={() => setFailed(false)}>
            {t('exerciseGuide.retryDemo')}
          </button>
        </div>
      </>
    );
  }
  const { url } = credit;
  return (
    <div className={mediaClassName}>
      <div className="flex h-full flex-col bg-black">
        <ClipViewer
          name={name}
          demo={{ clip: { url }, frames: [] }}
          onFailure={() => setFailed(true)}
        />
        <DemoCredits target={infoTarget} href={url} label={`wger · ${credit.author}`} />
      </div>
    </div>
  );
}

function DemoRequest(props: Props & { noticeId: string; movement?: string }) {
  const { t } = useTranslation();
  const { movement, noticeId } = props;
  const [requested, setRequested] = useState(false);
  const [query, setQuery] = useState(props.searchName ?? '');
  const [selection, setSelection] = useState<SelectedDemo>();
  const [attempt, setAttempt] = useState(0);
  const slug = selection?.choice.id ?? movement;
  if (requested && !movement && catalogVideoFor(props.id)) return <CatalogVideo {...props} />;
  if (requested && slug) {
    return (
      <>
        {selection && (
          <div className="flex items-center justify-between gap-2 px-4 py-2 pr-16 text-sm">
            <span>{selection.choice.name}</span>
            <button
              type="button"
              className={demoButton}
              onClick={() => {
                setQuery(selection.query);
                setSelection(undefined);
              }}
            >
              {t('exerciseGuide.changeDemo')}
            </button>
          </div>
        )}
        <RequestedDemo
          key={attempt}
          {...props}
          movement={slug}
          selection={selection}
          retry={() => setAttempt(attempt + 1)}
        />
      </>
    );
  }
  return (
    <>
      <div className={props.mediaClassName}>{props.children}</div>
      {requested ? (
        <>
          {props.guide}
          <DemoFinder initial={query} onSelect={setSelection} />
        </>
      ) : (
        <div className="border-b border-border px-4 py-3">
          <button
            type="button"
            className={demoButton + ' flex w-full items-center justify-center gap-2'}
            aria-describedby={noticeId}
            onClick={() => setRequested(true)}
          >
            <Play aria-hidden="true" className="h-4 w-4" />
            {t('exerciseGuide.loadDemo')}
          </button>
        </div>
      )}
    </>
  );
}

type RequestProps = Props & { movement: string; selection?: SelectedDemo; retry: () => void };

function RequestedDemo({
  infoTarget,
  id,
  name,
  children,
  mediaClassName,
  movement,
  selection,
  retry,
}: RequestProps) {
  const { t } = useTranslation();
  const motion = selection?.choice.motion;
  const schema = useMemo(() => demoSchema(movement, motion), [movement, motion]);
  const demo = useDemoRequest<ExerciseDemo>(
    selection ? { q: selection.query, selected: movement } : { id },
    schema
  );
  const [failed, setFailed] = useState(false);
  if (!demo || failed) {
    return (
      <>
        <div className={mediaClassName}>{children}</div>
        <div className="flex items-center gap-2 px-4 pt-3 text-sm text-foreground/80">
          <p role="status">
            {t(demo === undefined ? 'common.loading' : 'exerciseGuide.demoUnavailable')}
          </p>
          {demo !== undefined && (
            <button type="button" className={demoButton} onClick={retry}>
              {t('exerciseGuide.retryDemo')}
            </button>
          )}
        </div>
      </>
    );
  }
  const demoName = selection?.choice.name ?? name;
  const onFailure = () => setFailed(true);
  return (
    <div className={mediaClassName}>
      <div className="flex h-full flex-col bg-black">
        {demo.motion === 'still' ? (
          <PoseViewer demo={demo} name={demoName} onFailure={onFailure} />
        ) : (
          <ClipViewer demo={demo} name={demoName} onFailure={onFailure} />
        )}
        <DemoCredits
          target={infoTarget}
          href={`https://crossfitos.com/exercises/${demo.id}`}
          label="CrossFitOS"
          attribution={demo.attribution.text}
        />
      </div>
    </div>
  );
}

function DemoCredits({
  target,
  href,
  label,
  attribution,
}: {
  target: HTMLDivElement | null;
  href: string;
  label: string;
  attribution?: string;
}) {
  if (!target) return null;
  return createPortal(
    <div className="leading-relaxed">
      {attribution && attribution !== label && <span>{attribution} </span>}
      <a className="underline" href={href} target="_blank" rel="noreferrer">
        {label}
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
    </div>,
    target
  );
}
