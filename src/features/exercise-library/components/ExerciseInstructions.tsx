import { useState } from 'react';
import { ChevronLeft, ChevronRight, RotateCcw, Lightbulb } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import spanishCatalogGuides from '../spanishCatalogGuides.json';
import { spanishVariationGuides } from '../spanishVariationGuides';
import { variationGuides } from '../variationGuides';
import { englishGuides } from '../englishGuides';
import { normalizeExerciseLibraryLocale } from '../locales';
import {
  hasInstructions,
  instructionParagraphs,
  sourceGuide,
  splitInstructions,
} from '../splitInstructions';
import type { ExerciseLibraryRecord } from '../types';

const spanishCatalog = new Map(Object.entries(spanishCatalogGuides));

const demoButton =
  'grid size-11 place-items-center rounded-lg bg-primary/15 text-foreground disabled:opacity-40';

const guides = new Map([
  ['wger:1748', ['setup', 'pressOut', 'return']],
  ['wger:132', ['setup', 'pushup', 'jump']],
  ['wger:265', ['setup', 'liftHips', 'lower']],
  ['wger:713', ['setup', 'lower', 'return']],
  ['wger:203', ['setup', 'lower', 'return']],
  ['wger:73', ['setup', 'lower', 'return']],
  ['wger:1551', ['setup', 'lower', 'return']],
  ['wger:320', ['setup', 'open', 'close']],
  ['wger:996', ['setup', 'drive', 'switch']],
]);

function SourceText({ description }: { description: string }) {
  const parts = splitInstructions(description);
  if (parts.length > 1)
    return (
      <ol className="list-decimal space-y-3 pl-5 marker:text-primary">
        {parts.map((part, i) => (
          <li key={i}>
            {instructionParagraphs(part).map((sentence, j) => (
              <p key={j}>{sentence}</p>
            ))}
          </li>
        ))}
      </ol>
    );
  return (
    <div className="space-y-3">
      {instructionParagraphs(description).map((part, i) => (
        <p key={i}>{part}</p>
      ))}
    </div>
  );
}

function selectGuide(
  exercise: ExerciseLibraryRecord,
  locale: string,
  description: string,
  labels: boolean
) {
  const language = normalizeExerciseLibraryLocale(locale);
  const candidate = variationGuides[exercise.id];
  const variation = candidate?.name === exercise.name ? candidate : undefined;
  const matchesSpanish =
    variation ||
    (exercise.id === 'wger:917' && exercise.name === 'Straight Bar Cable Front Raise') ||
    (exercise.id === 'wger:1603' && exercise.name === 'Leg curl with elastic');
  const reviewed =
    language === 'es' && matchesSpanish ? spanishVariationGuides[exercise.id] : undefined;
  const needsTranslation =
    language === 'es' &&
    exercise.source === 'wger' &&
    !labels &&
    (!hasInstructions(description) ||
      (!exercise.localizedContent?.es?.description && description === exercise.description));
  const entry = needsTranslation ? spanishCatalog.get(exercise.id) : undefined;
  const spanish = reviewed ?? (entry?.name === exercise.name ? entry?.steps : undefined);
  const fallback = needsTranslation && !spanish;
  const english =
    language === 'en' || fallback ? (variation?.steps ?? englishGuides[exercise.id]) : undefined;
  const sourceInEnglish =
    language === 'es' &&
    exercise.source === 'wger' &&
    !exercise.localizedContent?.es?.description &&
    description === exercise.description;
  return { guide: spanish ?? english, variation, fallback, sourceInEnglish };
}

const disclosure = 'cursor-pointer py-3 text-sm font-semibold text-foreground/90 marker:text-primary';
type GuideProps = { exercise: ExerciseLibraryRecord; locale: string; description: string };

function useGuide({ exercise, locale, description }: GuideProps) {
  const { t } = useTranslation();
  const labels = guides.get(exercise.id);
  const prefix = 'exerciseGuide.' + exercise.id.slice('wger:'.length);
  const { guide, variation, fallback, sourceInEnglish } = selectGuide(
    exercise,
    locale,
    description,
    Boolean(labels)
  );
  const authoredSteps =
    labels?.map((key, i) => ({ label: t('exerciseGuide.' + key), text: t(prefix + 'abc'[i]) })) ??
    (guide && guide.length > 1 ? guide : undefined)?.map((text) => ({ text, label: '' })) ??
    (Array.isArray(exercise.steps)
      ? exercise.steps
          .filter((step) => typeof step === 'string' && step.trim())
          .map((text) => ({ text, label: '' }))
      : []);
  const prose = guide?.length === 1 ? guide[0] : undefined;
  const source =
    exercise.id === 'wger:12' ? description.replace(/sides\.b$/, 'sides.') : description;
  const { intro, steps } =
    authoredSteps.length || prose ? { intro: '', steps: authoredSteps } : sourceGuide(source);
  return {
    t,
    labels,
    prefix,
    variation,
    fallback,
    sourceInEnglish,
    authoredSteps,
    prose,
    intro,
    steps,
  };
}

export function ExerciseWalkthrough(props: GuideProps) {
  const { t, fallback, prose, steps } = useGuide(props);
  const [index, setIndex] = useState(0);
  const text = steps[index]?.text ?? prose ?? props.description;
  if (!hasInstructions(text)) return null;
  return (
    <section className="border-b border-border bg-primary/10 px-4 py-3">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-violet-700 dark:text-violet-300">
          {t('exerciseGuide.walkthrough')} {steps.length > 1 && `· ${index + 1} / ${steps.length}`}
        </h3>
        {steps.length > 1 && (
          <div className="flex gap-1">
            <button
              type="button"
              className={demoButton}
              disabled={index === 0}
              aria-label={t('exerciseGuide.previousStep')}
              onClick={() => setIndex(index - 1)}
            >
              <ChevronLeft size={18} />
            </button>
            <button
              type="button"
              className={demoButton}
              aria-label={t(
                index === steps.length - 1 ? 'exerciseGuide.replay' : 'exerciseGuide.nextStep'
              )}
              onClick={() => setIndex((index + 1) % steps.length)}
            >
              {index === steps.length - 1 ? <RotateCcw size={18} /> : <ChevronRight size={18} />}
            </button>
          </div>
        )}
      </div>
      <p
        aria-live="polite"
        aria-atomic="true"
        lang={fallback ? 'en' : undefined}
        className="mt-2 text-sm leading-relaxed text-foreground"
      >
        {steps[index]?.label && <strong className="block">{steps[index].label}</strong>}
        {text}
      </p>
    </section>
  );
}

export function ExerciseInstructions(props: GuideProps) {
  const { description } = props;
  const {
    t,
    labels,
    prefix,
    variation,
    fallback,
    sourceInEnglish,
    authoredSteps,
    prose,
    intro,
    steps,
  } = useGuide(props);
  return (
    <section className="min-w-0 space-y-4 break-words text-[15px] leading-relaxed text-foreground/85">
      <h3 className="text-xl font-bold tracking-tight text-foreground">{t('exerciseGuide.how')}</h3>
      {fallback && (steps.length > 0 || hasInstructions(description)) && (
        <p className="text-sm text-muted-foreground">{t('exerciseGuide.englishFallback')}</p>
      )}
      {intro && <SourceText description={intro} />}
      {steps.length > 0 ? (
        <ol lang={fallback ? 'en' : undefined} className="space-y-4">
          {steps.map(({ label, text }, index) => (
            <li key={index} className="flex gap-3">
              <span
                aria-hidden
                className="grid size-7 shrink-0 place-content-center rounded-full border border-primary/30 bg-primary/15 text-sm font-bold text-violet-700 dark:text-violet-300"
              >
                {index + 1}
              </span>
              <div>
                {label && <strong className="block text-base text-foreground">{label}</strong>}
                {instructionParagraphs(text).map((part, i) => (
                  <p className="mb-2 last:mb-0" key={i}>
                    {part}
                  </p>
                ))}
              </div>
            </li>
          ))}
        </ol>
      ) : prose ? (
        <p>{prose}</p>
      ) : hasInstructions(description) ? (
        <div lang={fallback ? 'en' : undefined}>
          <SourceText description={description} />
        </div>
      ) : (
        <p>{t('exerciseGuide.missing')}</p>
      )}
      {labels && (
        <div className="flex gap-3 rounded-2xl bg-primary/10 p-4">
          <Lightbulb aria-hidden className="mt-1 size-5 shrink-0 text-violet-700 dark:text-violet-300" />
          <div>
            <strong className="block text-violet-700 dark:text-violet-300">{t('exerciseGuide.tip')}</strong>
            {t(prefix + 'tip')}
          </div>
        </div>
      )}
      <div className="divide-y divide-border">
        {labels && (
          <details>
            <summary className={disclosure}>{t('exerciseGuide.mistakes')}</summary>
            <p className="pb-3">{t(prefix + 'error')}</p>
          </details>
        )}
        {(authoredSteps.length > 0 || prose) && hasInstructions(description) && (
          <details>
            <summary className={disclosure}>
              {t(variation ? 'exerciseGuide.source' : 'exerciseGuide.more')}
              {sourceInEnglish && ' · English'}
            </summary>
            <div className="pb-3" lang={sourceInEnglish ? 'en' : undefined}>
              <SourceText description={description} />
            </div>
          </details>
        )}
      </div>
    </section>
  );
}
