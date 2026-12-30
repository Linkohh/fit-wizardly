import { useState } from 'react';
import { useDesktopAutoFocus } from '@/hooks/useDesktopAutoFocus';
import { Box, Heart, Search, SlidersHorizontal, Sparkles, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { cn } from '@/lib/utils';
import type {
  ExerciseLibraryFilterState,
  ExerciseLibraryOption,
} from '../types';

interface ExerciseLibraryFiltersProps {
  filters: ExerciseLibraryFilterState;
  categories: ExerciseLibraryOption[];
  muscles: ExerciseLibraryOption[];
  equipment: ExerciseLibraryOption[];
  onChange: (key: keyof ExerciseLibraryFilterState, value: string) => void;
  onClear: () => void;
  onlyFavorites?: boolean;
  onToggleFavorites?: () => void;
  /** Hide the "fits my setup" toggle when there is no setup to fit. */
  canFilterBySetup?: boolean;
  onlyFitsSetup?: boolean;
  onToggleFitsSetup?: () => void;
  /** Hide the "3D guides" toggle when the 3D feature flag is off. */
  canFilterBy3D?: boolean;
  only3D?: boolean;
  onToggle3D?: () => void;
  hasActiveFilters?: boolean;
}

function ToggleChip({
  pressed,
  onClick,
  icon: Icon,
  fillWhenPressed = true,
  children,
}: {
  pressed: boolean;
  onClick?: () => void;
  icon: typeof Heart;
  fillWhenPressed?: boolean;
  children: string;
}) {
  return (
    <Button
      type="button"
      variant="outline"
      aria-pressed={pressed}
      onClick={onClick}
      className={cn(
        'h-11 gap-2 rounded-full px-4',
        pressed && 'border-primary bg-primary/10 text-foreground'
      )}
    >
      <Icon
        className={cn(
          'h-4 w-4',
          pressed && (fillWhenPressed ? 'fill-current text-primary' : 'text-primary')
        )}
      />
      {children}
    </Button>
  );
}

/**
 * One search box, the two filters people reach for most (muscle, equipment) and
 * two quick toggles. Category sits behind "More filters" so the first screen is
 * not a wall of controls.
 */
export function ExerciseLibraryFilters({
  filters,
  categories,
  muscles,
  equipment,
  onChange,
  onClear,
  onlyFavorites = false,
  onToggleFavorites,
  canFilterBySetup = false,
  onlyFitsSetup = false,
  onToggleFitsSetup,
  canFilterBy3D = false,
  only3D = false,
  onToggle3D,
  hasActiveFilters = false,
}: ExerciseLibraryFiltersProps) {
  const { t } = useTranslation();
  const [showMore, setShowMore] = useState(filters.category !== 'all');
  const moreOpen = showMore || filters.category !== 'all';
  const searchRef = useDesktopAutoFocus<HTMLInputElement>();

  return (
    <section
      aria-label={t('exercises.library.filters.title')}
      className="space-y-3 rounded-[28px] border border-border/50 bg-muted/50 p-4 backdrop-blur-xl dark:border-white/10 dark:bg-black/20 sm:p-5"
    >
      <label className="relative block max-w-xl">
        <Search className="pointer-events-none absolute left-3 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
        <Input
          ref={searchRef}
          data-page-search
          value={filters.search}
          onChange={(event) => onChange('search', event.target.value)}
          onKeyDown={(event) => {
            if (event.key !== 'Escape') return;
            // First Esc clears, the next one leaves the field.
            if (filters.search) onChange('search', '');
            else event.currentTarget.blur();
          }}
          placeholder={t('exercises.library.search.placeholder')}
          aria-label={t('exercises.library.search.label')}
          className="h-12 pl-10 text-base"
          autoComplete="off"
          enterKeyHint="search"
        />
      </label>

      <div
        data-testid="exercise-library-filters-grid"
        className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[repeat(2,minmax(0,1fr))_auto_auto_auto]"
      >
        <Select value={filters.muscle} onValueChange={(value) => onChange('muscle', value)}>
          <SelectTrigger aria-label={t('exercises.library.filters.muscle_label')} className="h-11">
            <SelectValue placeholder={t('exercises.library.filters.muscle_placeholder')} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t('exercises.library.filters.all_muscles')}</SelectItem>
            {muscles.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={filters.equipment} onValueChange={(value) => onChange('equipment', value)}>
          <SelectTrigger aria-label={t('exercises.library.filters.equipment_label')} className="h-11">
            <SelectValue placeholder={t('exercises.library.filters.equipment_placeholder')} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t('exercises.library.filters.all_equipment')}</SelectItem>
            {equipment.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <div className="flex flex-wrap gap-2 sm:col-span-2 lg:col-span-3 lg:flex-nowrap">
          <ToggleChip pressed={onlyFavorites} onClick={onToggleFavorites} icon={Heart}>
            {t('exercises.library.filters.favorites')}
          </ToggleChip>
          {canFilterBySetup ? (
            <ToggleChip pressed={onlyFitsSetup} onClick={onToggleFitsSetup} icon={Sparkles}>
              {t('exercises.library.filters.fits_setup')}
            </ToggleChip>
          ) : null}
          {canFilterBy3D ? (
            <ToggleChip
              pressed={only3D}
              onClick={onToggle3D}
              icon={Box}
              fillWhenPressed={false}
            >
              {t('exercises.library.filters.guides_3d')}
            </ToggleChip>
          ) : null}
          <Button
            type="button"
            variant="ghost"
            aria-expanded={moreOpen}
            onClick={() => setShowMore((value) => !value)}
            className="h-11 gap-2 px-3 text-muted-foreground"
          >
            <SlidersHorizontal className="h-4 w-4" />
            {moreOpen ? t('exercises.library.filters.fewer') : t('exercises.library.filters.more')}
          </Button>
          {hasActiveFilters ? (
            <Button
              type="button"
              variant="ghost"
              className="h-11 gap-2 px-3"
              onClick={onClear}
              aria-label={t('exercises.library.filters.clear_label')}
            >
              <X className="h-4 w-4" />
              {t('exercises.library.filters.clear')}
            </Button>
          ) : null}
        </div>
      </div>

      {moreOpen ? (
        <div className="grid gap-3 sm:grid-cols-2">
          <Select value={filters.category} onValueChange={(value) => onChange('category', value)}>
            <SelectTrigger aria-label={t('exercises.library.filters.category_label')} className="h-11">
              <SelectValue placeholder={t('exercises.library.filters.category_placeholder')} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t('exercises.library.filters.all_categories')}</SelectItem>
              {categories.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      ) : null}
    </section>
  );
}
