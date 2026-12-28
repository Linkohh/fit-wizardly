import { ShieldCheck } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { galleryPhotos, isExcludedPhoto } from '../catalogPhotos';
import credits from '../imageCredits.json';
import { normalizeExerciseLibraryLocale } from '../locales';
import translationCredits from '../translationCredits.json';
import type { ExerciseLibraryRecord } from '../types';
import { formatTimestamp } from '../utils';

const licenses = new Map([
  [1, ['CC BY-SA 3.0', 'https://creativecommons.org/licenses/by-sa/3.0/']],
  [2, ['CC BY-SA 4.0', 'https://creativecommons.org/licenses/by-sa/4.0/']],
  [3, ['CC0', 'https://creativecommons.org/publicdomain/zero/1.0/']],
]);
interface ImageCredit {
  id: number;
  license: number;
  author: string;
  title: string;
  creator?: string;
  original?: string;
  source?: string;
}
const images = new Map<string, ImageCredit>(Object.entries(credits));
const translations = new Map(Object.entries(translationCredits));

function TextCredit({ id, locale }: { id: string; locale: string }) {
  const { t } = useTranslation();
  const credit = translations.get(id + ':' + locale);
  if (!credit) return null;
  const license = licenses.get(credit.license);
  if (!license) return <p>{t('exerciseGuide.unknownLicense')}</p>;
  return (
    <p>
      {t('exerciseGuide.textCredit')} ({locale.toUpperCase()}) ·{' '}
      {credit.author && credit.author + ' · '}
      <a className="underline" href={license[1]} target="_blank" rel="noreferrer">
        {license[0]}
      </a>
    </p>
  );
}

function PhotoCredit({ url, index }: { url: string; index: number }) {
  const { t } = useTranslation();
  const image = images.get(url);
  const license = image && licenses.get(image.license);
  if (!image || !license) return <p>{t('exerciseGuide.unknownLicense')}</p>;
  return (
    <p>
      <a
        className="underline"
        href={`https://wger.de/api/v2/exerciseimage/${image.id}/`}
        target="_blank"
        rel="noreferrer"
      >
        {t('exerciseGuide.imageCredit')} {index + 1}
      </a>
      {image.title && ' · ' + image.title}
      {image.author && ' · ' + image.author} ·{' '}
      <a className="underline" href={license[1]} target="_blank" rel="noreferrer">
        {license[0]}
      </a>
      {(['source', 'creator', 'original'] as const).map(
        (key) =>
          image[key] && (
            <span key={key}>
              {' '}
              ·{' '}
              <a className="underline" target="_blank" rel="noreferrer" href={image[key]}>
                {t('exerciseGuide.credit' + key)}
              </a>
            </span>
          )
      )}
    </p>
  );
}

export function ExerciseCredits({
  exercise,
  locale = 'en',
}: {
  exercise: ExerciseLibraryRecord;
  locale?: string;
}) {
  const language = normalizeExerciseLibraryLocale(locale);
  const { t } = useTranslation();
  const { licenseInfo: info, imageUrl, sourceId } = exercise;
  const wger = exercise.source === 'wger' && Boolean(sourceId);
  const authors = [...new Set([info?.author, ...(info?.authorHistory ?? [])])].filter(
    (name) => name && !name.includes('@')
  );
  const photos =
    wger && imageUrl && !isExcludedPhoto(imageUrl)
      ? galleryPhotos(imageUrl, exercise.imageUrls ?? [])
      : [];
  return (
    <section className="rounded-[28px] border border-border bg-muted/60 p-5">
      <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold uppercase tracking-[0.18em] text-foreground/80">
        <ShieldCheck aria-hidden className="h-4 w-4" />
        {t('exerciseGuide.credits')}
      </h3>
      <div className="space-y-3 break-words text-sm text-foreground/80">
        {wger ? (
          <a
            className="underline"
            href={`https://wger.de/api/v2/exerciseinfo/${sourceId}/`}
            target="_blank"
            rel="noreferrer"
          >
            wger · {sourceId}
          </a>
        ) : (
          <p>{t('exerciseGuide.localSource')}</p>
        )}
        <p>
          {t('exerciseGuide.synced')} · {formatTimestamp(exercise.lastSyncedAt)}
        </p>
        {info ? (
          <>
            {wger && <p>{t('exerciseGuide.adaptation')}</p>}
            <p>{authors.join(', ') || t('exerciseGuide.sourceCredits')}</p>
            {info.url ? (
              <a
                className="underline"
                href={info.url.replace(/^http:/, 'https:')}
                target="_blank"
                rel="noreferrer"
              >
                {info.shortName}
              </a>
            ) : (
              <p>{info.shortName}</p>
            )}
          </>
        ) : (
          <p>{t('exerciseGuide.unknownLicense')}</p>
        )}
        {wger && <TextCredit id={exercise.id} locale="en" />}
        {wger && language !== 'en' && <TextCredit id={exercise.id} locale={language} />}
        {photos.map((url, index) => (
          <PhotoCredit key={url} url={url} index={index} />
        ))}
      </div>
    </section>
  );
}
