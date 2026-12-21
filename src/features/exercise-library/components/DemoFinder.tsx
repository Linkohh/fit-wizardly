import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { demoQuery, demoResults, type DemoChoice } from '@/lib/exerciseDemo';
import { useDemoRequest } from '../useDemoRequest';

export const demoButton =
  'min-h-11 rounded-lg bg-violet-400/20 px-4 py-2 text-sm font-semibold text-white hover:bg-violet-400/30 focus-visible:outline focus-visible:outline-violet-300';

export type SelectedDemo = { query: string; choice: DemoChoice };
type Select = (selection: SelectedDemo) => void;

function Results({ query, onSelect }: { query: string; onSelect: Select }) {
  const { t } = useTranslation();
  const results = useDemoRequest({ q: query }, demoResults);
  if (results === undefined) return <p role="status">{t('common.loading')}</p>;
  if (!results) return <p role="status">{t('exerciseGuide.demoUnavailable')}</p>;
  if (!results.length) return <p role="status">{t('exerciseGuide.noDemoMatches')}</p>;
  return (
    <div className="grid gap-1">
      <p role="status">{t('exerciseGuide.chooseDemo')}</p>
      {results.map((choice) => (
        <button
          key={choice.id}
          type="button"
          className={demoButton + ' text-left'}
          onClick={() => onSelect({ choice, query })}
        >
          {choice.name}
        </button>
      ))}
    </div>
  );
}

export function DemoFinder({ initial, onSelect }: { initial: string; onSelect: Select }) {
  const { t } = useTranslation();
  const notice = useId();
  const [text, setText] = useState(initial);
  const [search, setSearch] = useState(() => ({
    query: demoQuery.safeParse(initial).data ?? '',
    attempt: 0,
  }));
  const parsed = demoQuery.safeParse(text);
  return (
    <div className="grid gap-3 border-b border-white/10 px-4 py-3 text-sm text-white/80">
      <details>
        <summary className="cursor-pointer py-2 marker:text-violet-300">
          {t('exerciseGuide.searchPrivacy')}
        </summary>
        <p id={notice}>{t('exerciseGuide.demoSearchNotice')}</p>
      </details>
      <form
        className="flex gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          if (parsed.success) setSearch({ query: parsed.data, attempt: search.attempt + 1 });
        }}
      >
        <input
          type="search"
          aria-label={t('exerciseGuide.demoSearch')}
          aria-describedby={notice}
          placeholder={t('exerciseGuide.demoSearch')}
          className="min-w-0 flex-1 rounded-lg border border-white/30 bg-black/20 px-3 text-base text-white"
          value={text}
          maxLength={80}
          onChange={(event) => setText(event.target.value)}
        />
        <button
          className={demoButton + ' disabled:opacity-50'}
          type="submit"
          disabled={!parsed.success}
        >
          {t('exerciseGuide.searchDemos')}
        </button>
      </form>
      {text && !parsed.success && <p role="status">{t('exerciseGuide.invalidDemoSearch')}</p>}
      {search.query && search.query === text.trim() && (
        <Results key={search.attempt} query={search.query} onSelect={onSelect} />
      )}
    </div>
  );
}
