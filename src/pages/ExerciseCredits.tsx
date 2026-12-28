import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { BackButton } from '@/components/navigation/BackButton';
import { Input } from '@/components/ui/input';
import { catalogVideoFor } from '@/features/exercise-library/catalogVideos';
import { ExerciseCredits } from '@/features/exercise-library/components/ExerciseCredits';
import { resolveExerciseLibraryDisplayContent } from '@/features/exercise-library/display';
import { useExerciseLibrary } from '@/features/exercise-library/useExerciseLibrary';

const RESULT_LIMIT = 30;
const link = 'underline underline-offset-2';
const external = { target: '_blank', rel: 'noreferrer' } as const;

/** Every source and license behind the exercise content, kept out of the workout screens. */
export default function ExerciseCreditsPage() {
  const { t, i18n } = useTranslation();
  const { records } = useExerciseLibrary();
  const [query, setQuery] = useState('');
  const [openId, setOpenId] = useState<string | null>(null);

  const needle = query.trim().toLowerCase();
  const named = records.map((record) => ({
    record,
    name: resolveExerciseLibraryDisplayContent(record, i18n.language).name,
  }));
  const matches = named.filter(({ name }) => name.toLowerCase().includes(needle)).slice(0, RESULT_LIMIT);

  return (
    <div className="container mx-auto min-h-screen max-w-3xl space-y-8 px-4 py-8">
      <div>
        <BackButton className="mb-2" />
        <h1 className="text-3xl font-bold gradient-text">{t('credits_page.title')}</h1>
        <p className="mt-2 text-muted-foreground">{t('credits_page.intro')}</p>
      </div>

      <section className="space-y-2">
        <h2 className="font-display text-xl font-semibold">{t('credits_page.models_title')}</h2>
        <p className="text-sm text-muted-foreground">{t('exerciseGuide.credits3d')}</p>
        <a className={`${link} text-sm`} href="https://opensource.org/licenses/MIT" {...external}>
          MIT
        </a>
      </section>

      <section className="space-y-2">
        <h2 className="font-display text-xl font-semibold">{t('credits_page.demos_title')}</h2>
        <p className="text-sm text-muted-foreground">{t('credits_page.demos_text')}</p>
        <p className="flex flex-wrap gap-4 text-sm">
          <a className={link} href="https://crossfitos.com" {...external}>
            CrossFitOS
          </a>
          <a className={link} href="https://wger.de" {...external}>
            wger
          </a>
          <a className={link} href="https://creativecommons.org/licenses/by-sa/4.0/" {...external}>
            CC BY-SA 4.0
          </a>
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="font-display text-xl font-semibold">{t('credits_page.exercises_title')}</h2>
        <Input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={t('credits_page.search')}
          aria-label={t('credits_page.search')}
        />
        {!matches.length && <p role="status">{t('credits_page.no_results')}</p>}
        <ul className="divide-y divide-border">
          {matches.map(({ record, name }) => {
            const open = openId === record.id;
            const video = open ? catalogVideoFor(record.id) : undefined;
            return (
              <li key={record.id}>
                <button
                  type="button"
                  aria-expanded={open}
                  onClick={() => setOpenId(open ? null : record.id)}
                  className="min-h-11 w-full py-2 text-left text-sm font-medium"
                >
                  {name}
                </button>
                {open && (
                  <div className="space-y-3 pb-4">
                    <ExerciseCredits exercise={record} locale={i18n.language} />
                    {video && (
                      <p className="text-sm text-muted-foreground">
                        {t('exerciseGuide.video')} ·{' '}
                        <a className={link} href={video.url} {...external}>
                          wger · {video.author}
                        </a>{' '}
                        · CC BY-SA 4.0
                      </p>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
