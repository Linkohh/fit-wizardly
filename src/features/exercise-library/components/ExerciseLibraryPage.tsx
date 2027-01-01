import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { Database, ShieldCheck, LayoutGrid, List } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { useBookColumns } from '@/components/foldable/useBookColumns';
import { useInteractionLifecycle } from '@/hooks/useExerciseInteraction';
import { Exercise3DSheet } from '@/features/exercise-3d/components/Exercise3DSheet';
import { motionFavoriteId, useFavoriteMotions } from '@/features/exercise-3d/favorites';
import type { MotionExercise } from '@/features/exercise-3d/motionCatalog';
import { isExercise3DEnabled } from '@/lib/featureFlags';
import { useCustomExerciseStore } from '@/stores/customExerciseStore';
import { usePreferencesStore } from '@/stores/preferencesStore';
import { useWizardStore } from '@/stores/wizardStore';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { ExerciseSkeletonGrid } from '@/components/exercises/ExerciseCardSkeleton';
import { StateCard } from '@/components/ui/state-card';
import {
  EQUIPMENT_OPTIONS,
  MUSCLE_DATA,
  type Equipment,
  type MuscleGroup,
} from '@/types/fitness';
import type {
  ExerciseLibraryFilterState,
  ExerciseLibraryOption,
  ExerciseLibraryRecord,
} from '../types';
import { reviewLibraryRecord } from '../display';
import { buildCatalogView, getSetupScores } from '../catalogView';
import { getRecordSearchIndex } from '../recordSearch';
import { adaptCustomExerciseRecord } from '../legacy';
import { useExerciseLibrary } from '../useExerciseLibrary';
import { useCatalogRefresh } from '../useCatalogRefresh';
import { describeSyncError } from '../syncErrorReason';
import { useLiveTopUp } from '../useLiveTopUp';
import { usePreconnect } from '../usePreconnect';
import { ExerciseLibraryCard } from './ExerciseLibraryCard';
import { ExerciseLibraryDetailModal } from './ExerciseLibraryDetailModal';
import { ExerciseLibraryFilters } from './ExerciseLibraryFilters';
import { FavoritesStrip, type FavoriteItem } from './FavoritesStrip';

const VIEW_KEY = 'fitwizard-exercise-view';

const INITIAL_FILTERS: ExerciseLibraryFilterState = {
  search: '',
  category: 'all',
  muscle: 'all',
  equipment: 'all',
};

/** A short first page keeps the screen calm; more loads on request. */
const PAGE_SIZE = 12;

function buildOptions(values: string[]): ExerciseLibraryOption[] {
  return Array.from(new Set(values))
    .filter(Boolean)
    .sort((left, right) => left.localeCompare(right))
    .map((value) => ({ value, label: value }));
}

function getRelatedExercises(current: ExerciseLibraryRecord, records: ExerciseLibraryRecord[]) {
  return records
    .filter((record) => record.id !== current.id)
    .map((record) => {
      let score = 0;
      if (record.category.slug === current.category.slug) score += 4;
      if (record.primaryMuscles.some((item) => current.primaryMuscles.includes(item))) score += 5;
      if (record.secondaryMuscles.some((item) => current.primaryMuscles.includes(item))) score += 2;
      if (record.equipment.some((item) => current.equipment.includes(item))) score += 1;
      return { record, score };
    })
    .filter((entry) => entry.score > 0)
    .sort((left, right) => right.score - left.score)
    .slice(0, 4)
    .map((entry) => entry.record);
}

export function ExerciseLibraryPage() {
  const [cardGridRef, cardGridColumns] = useBookColumns();
  const { t } = useTranslation();
  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const [onlyFavorites, setOnlyFavorites] = useState(false);
  const [onlyFitsSetup, setOnlyFitsSetup] = useState(false);
  const [only3D, setOnly3D] = useState(false);
  const canFilterBy3D = isExercise3DEnabled();
  const activeOnly3D = canFilterBy3D && only3D;
  const [page, setPage] = useState(1);
  const [view, setView] = useState<'grid' | 'list'>(() =>
    localStorage.getItem(VIEW_KEY) === 'list' ? 'list' : 'grid'
  );
  const chooseView = (next: 'grid' | 'list') => {
    setView(next);
    localStorage.setItem(VIEW_KEY, next);
  };
  const [selectedExercise, setSelectedExercise] = useState<ExerciseLibraryRecord | null>(null);
  const detailTrigger = useRef<HTMLElement | null>(null);
  const openFromCard = useCallback((exercise: ExerciseLibraryRecord, trigger: HTMLElement) => {
    detailTrigger.current = trigger;
    setSelectedExercise(exercise);
  }, []);

  function restoreCardFocus(event: Event) {
    const card = detailTrigger.current;
    detailTrigger.current = null;
    if (!card?.isConnected) return;
    event.preventDefault();
    card.focus({ preventScroll: true });
  }

  const [selectedMotion, setSelectedMotion] = useState<MotionExercise | null>(null);

  const [showCustomComposer, setShowCustomComposer] = useState(false);
  const [customName, setCustomName] = useState('');
  const [customPrimaryMuscle, setCustomPrimaryMuscle] = useState<MuscleGroup>('chest');
  const [customEquipment, setCustomEquipment] = useState<Equipment>('bodyweight');
  const [customCues, setCustomCues] = useState('');
  const [customDescription, setCustomDescription] = useState('');
  const { records: sourceRecords, syncStatus, error, refresh } = useExerciseLibrary();
  const records = useMemo(() => sourceRecords.map(reviewLibraryRecord), [sourceRecords]);
  const { isRefreshPending, refreshCatalog } = useCatalogRefresh(refresh);
  const resultsCountRef = useRef<HTMLParagraphElement>(null);
  const retryButtonRef = useRef<HTMLButtonElement>(null);
  const targetMuscles = useWizardStore((state) => state.selections.targetMuscles);
  const wizardEquipment = useWizardStore((state) => state.selections.equipment);
  const customExercises = useCustomExerciseStore((state) => state.customExercises);
  const addCustomExercise = useCustomExerciseStore((state) => state.addCustomExercise);
  const favorites = usePreferencesStore((state) => state.favorites);
  // One flush timer / trending fetch for the whole screen, not one per card.
  useInteractionLifecycle();
  // The input stays instant; the list may lag a frame behind on slow devices.
  const deferredFilters = useDeferredValue(filters);

  // Favorites float to the top, but from a snapshot: tapping a heart must not make
  // the card jump away. The snapshot refreshes when the list is re-filtered, and
  // once when saved favorites finish loading from the device.
  const [orderingFavorites, setOrderingFavorites] = useState<ReadonlySet<string>>(
    () => new Set(favorites)
  );
  useEffect(
    () =>
      usePreferencesStore.persist?.onFinishHydration(() => {
        setOrderingFavorites(new Set(usePreferencesStore.getState().favorites));
      }),
    []
  );
  const liveFavoriteIds = useMemo(() => new Set(favorites), [favorites]);

  const customRecords = useMemo(
    () => customExercises.map(adaptCustomExerciseRecord),
    [customExercises]
  );

  const categories = useMemo(
    () => buildOptions(records.map((record) => record.category.name)),
    [records]
  );
  const muscles = useMemo(
    () =>
      buildOptions(
        records.flatMap((record) =>
          record.primaryMuscles.concat(record.secondaryMuscles)
        )
      ),
    [records]
  );
  const equipment = useMemo(
    () => buildOptions(records.flatMap((record) => record.equipment)),
    [records]
  );

  // The wizard starts with equipment preset to bodyweight, which nobody chose.
  // Treat the setup as the user's own only once they picked muscles or other gear.
  const hasChosenSetup =
    targetMuscles.length > 0 || wizardEquipment.some((item) => item !== 'bodyweight');
  const setupScores = useMemo(
    () => (hasChosenSetup ? getSetupScores(records, targetMuscles, wizardEquipment) : new Map<string, number>()),
    [records, hasChosenSetup, targetMuscles, wizardEquipment]
  );
  const canFilterBySetup = setupScores.size > 0;

  const filteredRecords = useMemo(
    () =>
      buildCatalogView(records, {
        filters: deferredFilters,
        favoriteIds: orderingFavorites,
        liveFavoriteIds,
        onlyFavorites,
        setupScores,
        onlyFitsSetup,
        only3D: activeOnly3D,
      }),
    [
      records,
      deferredFilters,
      orderingFavorites,
      liveFavoriteIds,
      onlyFavorites,
      setupScores,
      onlyFitsSetup,
      activeOnly3D,
    ]
  );
  const pagedRecords = useMemo(
    () => filteredRecords.slice(0, page * PAGE_SIZE),
    [filteredRecords, page]
  );
  const hasMore = pagedRecords.length < filteredRecords.length;
  const hasLocalCatalog = records.length > 0;

  // Card photos come from one host: start connecting to it while this screen is open.
  const imageOrigin = useMemo(() => {
    const withImage = records.find((record) => record.imageUrl);
    if (!withImage?.imageUrl) return null;
    try {
      return new URL(withImage.imageUrl).origin;
    } catch {
      return null;
    }
  }, [records]);
  usePreconnect(imageOrigin);

  // Build the search index while the browser is idle, as soon as the catalog arrives,
  // so the first keystroke does not pay for it. (It is memoized per catalog.)
  useEffect(() => {
    if (records.length === 0) return;
    if (typeof requestIdleCallback !== 'function') {
      const timer = setTimeout(() => getRecordSearchIndex(records), 0);
      return () => clearTimeout(timer);
    }
    const handle = requestIdleCallback(() => getRecordSearchIndex(records), { timeout: 2000 });
    return () => cancelIdleCallback(handle);
  }, [records]);

  // The strip shows on the unfiltered screen. With only the Favorites filter on, the grid
  // below already holds library favorites, so the strip carries the 3D ones.
  const favoriteMotions = useFavoriteMotions(favorites);
  const narrowed =
    filters.category !== 'all' ||
    filters.muscle !== 'all' ||
    filters.equipment !== 'all' ||
    onlyFitsSetup ||
    activeOnly3D;
  const search = filters.search.trim().toLowerCase();
  const favoriteItems = useMemo(() => {
    if (narrowed || (!onlyFavorites && search)) return [];
    const recordsById = new Map(records.concat(customRecords).map((record) => [record.id, record]));
    const motionsById = new Map(favoriteMotions.map((motion) => [motionFavoriteId(motion.id), motion]));
    // Newest first.
    return [...favorites].reverse().flatMap((id): FavoriteItem[] => {
      const motion = motionsById.get(id);
      if (motion) return motion.name.toLowerCase().includes(search) ? [{ id, motion }] : [];
      const record = onlyFavorites ? undefined : recordsById.get(id);
      return record ? [{ id, record }] : [];
    });
  }, [narrowed, onlyFavorites, search, records, customRecords, favoriteMotions, favorites]);

  const filteredCustomRecords = useMemo(
    () => buildCatalogView(customRecords, { filters: deferredFilters }),
    [customRecords, deferredFilters]
  );
  const relatedExercises = useMemo(
    () => (selectedExercise ? getRelatedExercises(selectedExercise, records) : []),
    [records, selectedExercise]
  );

  const hasActiveFilters =
    filters.search !== '' ||
    filters.category !== 'all' ||
    filters.muscle !== 'all' ||
    filters.equipment !== 'all' ||
    onlyFavorites ||
    onlyFitsSetup ||
    activeOnly3D;

  // Online suggestions only make sense for a plain text search, not alongside other filters.
  const onlineQuery =
    deferredFilters.category === 'all' &&
    deferredFilters.muscle === 'all' &&
    deferredFilters.equipment === 'all' &&
    !onlyFavorites &&
    !onlyFitsSetup &&
    !activeOnly3D
      ? deferredFilters.search
      : '';
  const localNames = useMemo(
    () => filteredRecords.concat(filteredCustomRecords).map((record) => record.name),
    [filteredRecords, filteredCustomRecords]
  );
  const online = useLiveTopUp(onlineQuery, localNames);

  const resetListPosition = () => {
    setPage(1);
    setOrderingFavorites(new Set(favorites));
  };

  const handleFilterChange = (key: keyof ExerciseLibraryFilterState, value: string) => {
    setFilters((current) => ({ ...current, [key]: value }));
    resetListPosition();
  };

  const handleClearFilters = () => {
    setFilters(INITIAL_FILTERS);
    setOnlyFavorites(false);
    setOnlyFitsSetup(false);
    setOnly3D(false);
    resetListPosition();
  };

  const handleRetry = async () => {
    if (isRefreshPending) return;
    const didRefresh = await refreshCatalog();
    if (didRefresh && document.activeElement === retryButtonRef.current) {
      resultsCountRef.current?.focus();
    }
  };

  const handleCreateCustomExercise = () => {
    const trimmedName = customName.trim();
    if (!trimmedName) {
      toast.error(t('exercises.library.toast.name_required'));
      return;
    }

    const cues = customCues
      .split(',')
      .map((cue) => cue.trim())
      .filter(Boolean);

    const created = addCustomExercise({
      name: trimmedName,
      primaryMuscles: [customPrimaryMuscle],
      equipment: [customEquipment],
      cues: cues.length > 0 ? cues : [t('exercises.library.mine.default_cue')],
      description: customDescription.trim() || undefined,
    });

    const customRecord = adaptCustomExerciseRecord(created);
    setSelectedExercise(customRecord);
    setCustomName('');
    setCustomPrimaryMuscle('chest');
    setCustomEquipment('bodyweight');
    setCustomCues('');
    setCustomDescription('');
    setShowCustomComposer(false);
    toast.success(t('exercises.library.toast.saved'));
  };

  const showRefreshNotice = hasLocalCatalog && (Boolean(error) || isRefreshPending);
  // A plain sentence for why the last refresh failed. The raw message stays in the console.
  const failure = describeSyncError(error);
  const failureText = failure
    ? t(`exercises.library.status.reason_${failure.key}`, { code: failure.key === 'http' ? failure.code : undefined })
    : null;
  const noFavoritesYet = onlyFavorites && favorites.length === 0;
  // Only 3D movements match the Favorites filter: the strip is the result, not an empty list.
  const onlyMotionsMatch = onlyFavorites && filteredRecords.length === 0 && favoriteItems.length > 0;

  return (
    <div className="container-full space-y-6 py-8">
      <header className="space-y-2">
        <h1 className="text-3xl font-black tracking-tight text-foreground sm:text-4xl">
          {t('exercises.library.title')}
        </h1>
        <p className="max-w-[50ch] text-base leading-relaxed text-muted-foreground">
          {t('exercises.library.subtitle')}
        </p>
      </header>

      {error && !hasLocalCatalog ? (
        <StateCard
          title={t('exercises.library.status.issue_title')}
          description={failureText ?? t('exercises.library.status.reason_unknown')}
          icon={ShieldCheck}
          variant="error"
        />
      ) : null}

      <ExerciseLibraryFilters
        filters={filters}
        categories={categories}
        muscles={muscles}
        equipment={equipment}
        onChange={handleFilterChange}
        onClear={handleClearFilters}
        onlyFavorites={onlyFavorites}
        onToggleFavorites={() => {
          setOnlyFavorites((value) => !value);
          resetListPosition();
        }}
        canFilterBySetup={canFilterBySetup}
        onlyFitsSetup={onlyFitsSetup}
        onToggleFitsSetup={() => {
          setOnlyFitsSetup((value) => !value);
          resetListPosition();
        }}
        canFilterBy3D={canFilterBy3D}
        only3D={activeOnly3D}
        onToggle3D={() => {
          setOnly3D((value) => !value);
          resetListPosition();
        }}
        hasActiveFilters={hasActiveFilters}
      />

      {canFilterBy3D && (
        <Button asChild variant="outline" className="min-h-11 w-full sm:w-auto">
          <Link to="/exercises/3d">{t('browse3d.link')}</Link>
        </Button>
      )}

      <FavoritesStrip items={favoriteItems} onSelectRecord={openFromCard} onSelectMotion={setSelectedMotion} />

      <section aria-labelledby="exercise-list-heading" className="space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="exercise-list-heading" className="sr-only">
            {t('exercises.library.list.heading')}
          </h2>
          <p ref={resultsCountRef} tabIndex={-1} className={onlyMotionsMatch ? 'sr-only' : 'text-sm text-muted-foreground'} aria-live="polite">
            {t('exercises.library.showing', { shown: pagedRecords.length, total: filteredRecords.length })}
          </p>
          <div role="group" aria-label={t('exercises.library.view.label')} className="flex gap-1">
            {(['grid', 'list'] as const).map((option) => {
              const Icon = option === 'grid' ? LayoutGrid : List;
              return (
                <Button
                  key={option}
                  type="button"
                  variant={view === option ? 'secondary' : 'ghost'}
                  size="icon"
                  className="h-11 w-11"
                  aria-pressed={view === option}
                  aria-label={t(`exercises.library.view.${option}`)}
                  title={t(`exercises.library.view.${option}`)}
                  onClick={() => chooseView(option)}
                >
                  <Icon aria-hidden="true" className="h-4 w-4" />
                </Button>
              );
            })}
          </div>
        </div>

        {showRefreshNotice && (
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-md bg-muted/40 px-3 py-1 text-sm text-foreground">
            <p role="status">
              {t(isRefreshPending
                ? 'exercises.library.status.refreshing_saved'
                : 'exercises.library.status.showing_saved')}
            </p>
            <Button
              ref={retryButtonRef}
              variant="ghost"
              className="min-h-11 aria-disabled:opacity-50"
              aria-disabled={isRefreshPending}
              onClick={handleRetry}
            >
              {t('exercises.library.status.retry')}
            </Button>
          </div>
        )}

        {syncStatus === 'loading' && records.length === 0 ? (
          <ExerciseSkeletonGrid count={8} />
        ) : filteredRecords.length > 0 ? (
          <>
            <div
              ref={cardGridRef}
              style={cardGridColumns}
              className={view === 'list' ? 'grid gap-2 xl:grid-cols-2' : 'grid gap-4 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4'}
            >
              {pagedRecords.map((exercise, index) => (
                <ExerciseLibraryCard
                  key={exercise.id}
                  layout={view}
                  exercise={exercise}
                  onSelect={openFromCard}
                  index={index}
                />
              ))}
            </div>
            {hasMore ? (
              <div className="flex justify-center pt-2">
                <Button variant="outline" onClick={() => setPage((value) => value + 1)}>
                  {t('exercises.library.list.show_more')}
                </Button>
              </div>
            ) : null}
          </>
        ) : onlyMotionsMatch ? null : (
          <StateCard
            title={
              noFavoritesYet
                ? t('exercises.library.list.no_favorites_title')
                : t('exercises.library.list.empty_title')
            }
            description={
              noFavoritesYet
                ? t('exercises.library.list.no_favorites_description')
                : t('exercises.library.list.empty_description')
            }
            icon={Database}
            variant="empty"
          />
        )}
      </section>

      {online.results.length > 0 ? (
        <section aria-labelledby="online-heading" className="space-y-3 rounded-[28px] border border-border/50 bg-muted/40 p-5">
          <div>
            <h2 id="online-heading" className="text-lg font-bold text-foreground">
              {t('exercises.library.online.title')}
            </h2>
            <p className="text-sm text-muted-foreground">{t('exercises.library.online.subtitle')}</p>
          </div>
          <ul className="divide-y divide-border/40">
            {online.results.map((exercise) => (
              <li key={exercise.id} className="py-3">
                <p className="font-medium text-foreground">{exercise.name}</p>
                <p className="text-sm text-muted-foreground">
                  {[...exercise.targetMuscles.slice(0, 3), ...(exercise.equipment ?? []).slice(0, 2)].join(' · ')}
                </p>
              </li>
            ))}
          </ul>
        </section>
      ) : online.isSearching ? (
        <p className="text-sm text-muted-foreground" aria-live="polite">
          {t('exercises.library.online.searching')}
        </p>
      ) : null}

      <section className="rounded-[28px] border border-border/50 bg-muted/50 p-5 backdrop-blur-xl dark:border-white/10 dark:bg-black/20">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-2xl font-bold text-foreground">{t('exercises.library.mine.title')}</h2>
            <p className="text-sm text-muted-foreground">{t('exercises.library.mine.description')}</p>
          </div>

          <Button
            variant={showCustomComposer ? 'outline' : 'default'}
            // The dark theme's purple is 3.99:1 under white text (needs 4.5:1). Purple *text* on dark
            // needs the lighter value, so the token stays; only this fill is darkened (about 4.9:1).
            className="w-full sm:w-auto sm:self-start lg:self-auto lg:min-w-[180px] dark:bg-[color-mix(in_srgb,hsl(var(--primary))_90%,black)] dark:hover:bg-[color-mix(in_srgb,hsl(var(--primary))_82%,black)]"
            onClick={() => setShowCustomComposer((value) => !value)}
          >
            {showCustomComposer ? t('exercises.library.mine.close') : t('exercises.library.mine.add')}
          </Button>
        </div>

        {showCustomComposer ? (
          <div className="mt-5 space-y-4">
            <div className="grid gap-4 xl:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="custom-name">{t('exercises.library.mine.name_label')}</Label>
                <Input
                  id="custom-name"
                  value={customName}
                  onChange={(event) => setCustomName(event.target.value)}
                  placeholder={t('exercises.library.mine.name_placeholder')}
                  className="border-border/50 bg-muted/30 text-foreground dark:border-white/10 dark:bg-white/5"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="custom-description">{t('exercises.library.mine.description_label')}</Label>
                <Input
                  id="custom-description"
                  value={customDescription}
                  onChange={(event) => setCustomDescription(event.target.value)}
                  placeholder={t('exercises.library.mine.description_placeholder')}
                  className="border-border/50 bg-muted/30 text-foreground dark:border-white/10 dark:bg-white/5"
                />
              </div>
            </div>

            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              <div className="space-y-2">
                <Label>{t('exercises.library.mine.muscle_label')}</Label>
                <Select
                  value={customPrimaryMuscle}
                  onValueChange={(value) => setCustomPrimaryMuscle(value as MuscleGroup)}
                >
                  <SelectTrigger className="border-border/50 bg-muted/30 text-foreground dark:border-white/10 dark:bg-white/5">
                    <SelectValue placeholder={t('exercises.library.mine.muscle_placeholder')} />
                  </SelectTrigger>
                  <SelectContent>
                    {MUSCLE_DATA.map((muscle) => (
                      <SelectItem key={muscle.id} value={muscle.id}>
                        {muscle.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>{t('exercises.library.mine.equipment_label')}</Label>
                <Select
                  value={customEquipment}
                  onValueChange={(value) => setCustomEquipment(value as Equipment)}
                >
                  <SelectTrigger className="border-border/50 bg-muted/30 text-foreground dark:border-white/10 dark:bg-white/5">
                    <SelectValue placeholder={t('exercises.library.mine.equipment_placeholder')} />
                  </SelectTrigger>
                  <SelectContent>
                    {EQUIPMENT_OPTIONS.map((item) => (
                      <SelectItem key={item.id} value={item.id}>
                        {item.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2 md:col-span-2 xl:col-span-1">
                <Label htmlFor="custom-cues">{t('exercises.library.mine.cues_label')}</Label>
                <Input
                  id="custom-cues"
                  value={customCues}
                  onChange={(event) => setCustomCues(event.target.value)}
                  placeholder={t('exercises.library.mine.cues_placeholder')}
                  className="border-border/50 bg-muted/30 text-foreground dark:border-white/10 dark:bg-white/5"
                />
              </div>
            </div>

            <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground/50">
              {t('exercises.library.mine.local_note')}
            </p>

            <div className="flex justify-end">
              <Button className="min-w-[220px]" onClick={handleCreateCustomExercise}>
                {t('exercises.library.mine.save')}
              </Button>
            </div>
          </div>
        ) : null}

        {filteredCustomRecords.length > 0 ? (
          <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {filteredCustomRecords.map((exercise, index) => (
              <ExerciseLibraryCard
                key={exercise.id}
                exercise={exercise}
                onSelect={openFromCard}
                index={index}
              />
            ))}
          </div>
        ) : customRecords.length === 0 ? (
          <p className="mt-6 text-sm text-muted-foreground">{t('exercises.library.mine.empty')}</p>
        ) : (
          <p className="mt-6 text-sm text-muted-foreground">{t('exercises.library.mine.no_match')}</p>
        )}
      </section>

      <ExerciseLibraryDetailModal
        exercise={selectedExercise}
        relatedExercises={relatedExercises}
        onClose={() => setSelectedExercise(null)}
        onCloseAutoFocus={restoreCardFocus}
        onSelectRelated={setSelectedExercise}
      />
      <Exercise3DSheet
        target={
          selectedMotion && {
            exercise: { id: motionFavoriteId(selectedMotion.id), name: selectedMotion.name },
            motion: selectedMotion,
          }
        }
        onClose={() => setSelectedMotion(null)}
      />
    </div>
  );
}
