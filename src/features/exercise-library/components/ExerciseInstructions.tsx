import { Lightbulb } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { englishOverviews } from '../englishOverviews';
import { englishGuides } from '../englishGuides';
import { normalizeExerciseLibraryLocale } from '../locales';
import {
  hasInstructions,
  instructionParagraphs,
  sourceGuide,
  splitInstructions,
} from '../splitInstructions';
import type { ExerciseLibraryRecord } from '../types';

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
      <ol className="list-decimal space-y-3 pl-5 marker:text-violet-300">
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

const disclosure = 'cursor-pointer py-3 text-sm font-semibold text-white/90 marker:text-violet-300';
export function ExerciseInstructions({
  exercise,
  locale,
  description,
}: {
  exercise: ExerciseLibraryRecord;
  locale: string;
  description: string;
}) {
  const { t } = useTranslation();
  const labels = guides.get(exercise.id);
  const prefix = 'exerciseGuide.' + exercise.id.slice('wger:'.length);
  const isEnglish = normalizeExerciseLibraryLocale(locale) === 'en';
  const english = isEnglish ? englishGuides[exercise.id] : undefined;
  const authoredSteps =
    labels?.map((key, i) => ({ label: t('exerciseGuide.' + key), text: t(prefix + 'abc'[i]) })) ??
    english?.map((text) => ({ text, label: '' })) ??
    (Array.isArray(exercise.steps)
      ? exercise.steps
          .filter((step) => typeof step === 'string' && step.trim())
          .map((text) => ({ text, label: '' }))
      : []);
  const { intro, steps } = authoredSteps.length
    ? { intro: '', steps: authoredSteps }
    : sourceGuide(description);
  const overview =
    isEnglish && !steps.length && hasInstructions(description)
      ? englishOverviews.get(exercise.id)
      : undefined;
  return (
    <section className="min-w-0 space-y-4 break-words text-[15px] leading-relaxed text-white/85">
      <h3 className="text-xl font-bold tracking-tight text-white">
        {t(overview ? 'exerciseGuide.overview' : 'exerciseGuide.how')}
      </h3>
      {intro && <SourceText description={intro} />}
      {steps.length > 0 ? (
        <ol className="space-y-4">
          {steps.map(({ label, text }, index) => (
            <li key={index} className="flex gap-3">
              <span
                aria-hidden
                className="grid size-7 shrink-0 place-content-center rounded-full border border-violet-400/30 bg-violet-400/15 text-sm font-bold text-violet-200"
              >
                {index + 1}
              </span>
              <div>
                {label && <strong className="block text-base text-white">{label}</strong>}
                {instructionParagraphs(text).map((part, i) => (
                  <p className="mb-2 last:mb-0" key={i}>
                    {part}
                  </p>
                ))}
              </div>
            </li>
          ))}
        </ol>
      ) : overview ? (
        <p>{overview}</p>
      ) : hasInstructions(description) ? (
        <SourceText description={description} />
      ) : (
        <p>{t('exerciseGuide.missing')}</p>
      )}
      {labels && (
        <div className="flex gap-3 rounded-2xl bg-violet-400/10 p-4">
          <Lightbulb aria-hidden className="mt-1 size-5 shrink-0 text-violet-300" />
          <div>
            <strong className="block text-violet-200">{t('exerciseGuide.tip')}</strong>
            {t(prefix + 'tip')}
          </div>
        </div>
      )}
      <div className="divide-y divide-white/10">
        {labels && (
          <details>
            <summary className={disclosure}>{t('exerciseGuide.mistakes')}</summary>
            <p className="pb-3">{t(prefix + 'error')}</p>
          </details>
        )}
        {(overview || authoredSteps.length > 0) && hasInstructions(description) && (
          <details>
            <summary className={disclosure}>
              {t(overview ? 'exerciseGuide.source' : 'exerciseGuide.more')}
            </summary>
            <div className="pb-3">
              <SourceText description={description} />
            </div>
          </details>
        )}
      </div>
    </section>
  );
}
