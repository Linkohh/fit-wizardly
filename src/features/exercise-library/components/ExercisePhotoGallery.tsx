import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/utils';
import { galleryPhotos } from '../catalogPhotos';

interface PhotoProps {
  alt: string;
  placeholder: ReactNode;
  onError: () => void;
}

const DETAIL_PHOTO_TIMEOUT_MS = 12_000;

function DetailPhoto({ src, alt, placeholder, onError }: PhotoProps & { src: string }) {
  const { t } = useTranslation();
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    if (loaded) return;
    const timeout = window.setTimeout(onError, DETAIL_PHOTO_TIMEOUT_MS);
    return () => window.clearTimeout(timeout);
  }, [loaded, onError]);

  return (
    <>
      {!loaded && (
        <div
          role="status"
          className="absolute inset-0 grid place-content-center justify-items-center gap-1 bg-background text-sm text-foreground"
        >
          {placeholder}
          {t('common.loading')}
        </div>
      )}
      <img
        src={src}
        alt={alt}
        loading="eager"
        decoding="async"
        className={cn('h-full w-full bg-white object-contain', !loaded && 'invisible')}
        onLoad={() => setLoaded(true)}
        onError={onError}
      />
    </>
  );
}

const control =
  'grid size-11 place-items-center rounded-full hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-inset';

function PhotoControls({
  index,
  total,
  select,
}: {
  index: number;
  total: number;
  select: (index: number) => void;
}) {
  const { t } = useTranslation();
  return (
    <div className="flex shrink-0 items-center justify-center gap-3 bg-black text-white">
      <button
        type="button"
        className={control}
        aria-label={t('exerciseGuide.previousImage')}
        onClick={() => select((index + total - 1) % total)}
      >
        <ChevronLeft aria-hidden size={18} />
      </button>
      <span aria-live="polite" aria-atomic="true" className="text-sm tabular-nums">
        {t('exerciseGuide.imageCount', { current: index + 1, total })}
      </span>
      <button
        type="button"
        className={control}
        aria-label={t('exerciseGuide.nextImage')}
        onClick={() => select((index + 1) % total)}
      >
        <ChevronRight aria-hidden size={18} />
      </button>
    </div>
  );
}

export function ExercisePhotoGallery({
  primary,
  alternatives,
  onError,
  ...photo
}: PhotoProps & { primary: string; alternatives: string[] }) {
  const [failed, setFailed] = useState<string[]>([]);
  const [selected, select] = useState(0);
  const images = galleryPhotos(primary, alternatives).filter((url) => !failed.includes(url));
  const index = selected % images.length;
  const src = images[index];
  const handleError = useCallback(() => {
    if (images.length === 1) return onError();
    setFailed((previous) => [...previous, src]);
  }, [images.length, onError, src]);

  return (
    <div className="flex h-full flex-col">
      <div className="relative min-h-0 flex-1">
        <DetailPhoto key={src} src={src} {...photo} onError={handleError} />
      </div>
      {images.length > 1 && <PhotoControls index={index} total={images.length} select={select} />}
    </div>
  );
}
