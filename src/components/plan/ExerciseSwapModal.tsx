import type {WizardSelections} from '@/types/fitness';
import {canReplace} from '@/lib/workoutSwap';
import {movementId} from '@/lib/equipmentRules';
import { useCallback, useDeferredValue, useMemo, useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import type { Exercise, ExercisePrescription } from '@/types/fitness';
import { Search, ArrowRight, Check } from 'lucide-react';
import { useTranslation, Trans } from 'react-i18next';
import { getExerciseDisplayName } from '@/lib/exerciseDisplay';
import { useExerciseDatabase } from '@/lib/exerciseRepository';
import { rankSwapCandidates } from '@/lib/swapCandidates';
import { useCustomExerciseStore } from '@/stores/customExerciseStore';

interface ExerciseSwapModalProps {
    isOpen: boolean;
    onClose: () => void;
    currentExercise: ExercisePrescription;
    onSwap?: (newExercise: Exercise) => void;
    allowedEquipment?: string[];
    selections?: WizardSelections;
    used?: string[];
    session?: boolean;
    onConfirmSetup?: (exercise: Exercise, excluded: string[], permanent: boolean) => void;
}

const VARIATION_ID_OVERRIDES: Record<string, string> = {};
/** Best alternatives shown first. */
const BEST_LIMIT = 6;
/** Most alternatives "Browse all" and search will list. */
const BROWSE_LIMIT = 40;

export function ExerciseSwapModal({
    isOpen,
    onClose,
    currentExercise,
    onSwap,
    allowedEquipment,selections,used,session,onConfirmSetup,
}: ExerciseSwapModalProps) {
    const { t, i18n } = useTranslation();
    const [broader, setBroader] = useState(false);
    const [excluded, setExcluded] = useState<string[]>([]);
    const [permanent, setPermanent] = useState(false);
    const [search, setSearch] = useState('');
    const [showAll, setShowAll] = useState(false);
    const [selectedExercise, setSelectedExercise] = useState<Exercise | null>(null);
    const { exercises: loadedExercises, isLoading, error } = useExerciseDatabase();
    const customExercises = useCustomExerciseStore((state) => state.customExercises);
    // Typing stays instant; the ranked list may trail a frame on slow phones.
    const deferredSearch = useDeferredValue(search);
    const exerciseDatabase = useMemo(() => {
        const all = [...customExercises, ...loadedExercises];
        if (!selections) return all;
        const available = {
            ...selections,
            equipment: selections.equipment.filter((tool) => !excluded.includes(tool)),
        };
        const seen = new Set<string>();
        return loadedExercises.filter((item) => {
            if (
                item.source === 'custom' ||
                seen.has(movementId(item)) ||
                !canReplace(currentExercise, item, available, used ?? [], broader)
            )
                return false;
            seen.add(movementId(item));
            return true;
        });
    }, [customExercises, loadedExercises, selections, excluded, used, currentExercise, broader]);

    const exerciseLookup = useMemo(() => {
        const lookup = new Map<string, Exercise>();
        exerciseDatabase.forEach((exercise) => {
            lookup.set(exercise.id.toLowerCase(), exercise);
            lookup.set(exercise.name.toLowerCase(), exercise);
        });
        return lookup;
    }, [exerciseDatabase]);

    const resolveVariationExercise = useCallback((variationName: string) => {
        const normalizedName = variationName.toLowerCase();
        const overrideId = VARIATION_ID_OVERRIDES[normalizedName];
        if (overrideId) {
            return exerciseLookup.get(overrideId.toLowerCase()) ?? null;
        }
        return exerciseLookup.get(normalizedName) ?? null;
    }, [exerciseLookup]);

    const variationGroups = useMemo(() => {
        const groups = {
            regression: [] as { name: string; description: string; exercise: Exercise | null }[],
            progression: [] as { name: string; description: string; exercise: Exercise | null }[],
            alternative: [] as { name: string; description: string; exercise: Exercise | null }[],
        };

        const variations = selections ? [] : (currentExercise.exercise.variations ?? []);
        const searchLower = search.trim().toLowerCase();

        variations.forEach((variation) => {
            if (searchLower) {
                const matchesSearch =
                    variation.name.toLowerCase().includes(searchLower) ||
                    variation.description.toLowerCase().includes(searchLower);
                if (!matchesSearch) return;
            }

            groups[variation.type].push({
                name: variation.name,
                description: variation.description,
                exercise: resolveVariationExercise(variation.name),
            });
        });

        return groups;
    }, [selections, currentExercise.exercise.variations, resolveVariationExercise, search]);

    const variationResultCount = useMemo(
        () =>
            variationGroups.regression.length +
            variationGroups.progression.length +
            variationGroups.alternative.length,
        [variationGroups]
    );

    // Rank first, then cut: the best matches are never dropped by the limit.
    const rankedExercises = useMemo(
        () =>
            rankSwapCandidates(exerciseDatabase, currentExercise.exercise, {
                allowedEquipment,
                search: deferredSearch,
                limit: BROWSE_LIMIT,
            }),
        [exerciseDatabase, currentExercise.exercise, allowedEquipment, deferredSearch]
    );
    const isSearching = deferredSearch.trim() !== '';
    const canBrowseAll = !isSearching && rankedExercises.length > BEST_LIMIT;
    const visibleExercises =
        isSearching || showAll ? rankedExercises : rankedExercises.slice(0, BEST_LIMIT);

    const isCatalogLoading = isLoading && exerciseDatabase.length === 0;
    const hasLoadError = Boolean(error) && exerciseDatabase.length === 0;

    const resetAndClose = () => {
        setSearch('');
        setShowAll(false);
        setSelectedExercise(null);
        onClose();
    };

    const handleConfirm = () => {
        if (selectedExercise && exerciseDatabase.some((item) => item.id === selectedExercise.id)) {
            if (onConfirmSetup) onConfirmSetup(selectedExercise, excluded, permanent);
            else onSwap?.(selectedExercise);
            resetAndClose();
        }
    };

    return (
        <Dialog open={isOpen} onOpenChange={(open) => !open && resetAndClose()}>
            <DialogContent className="max-w-lg max-h-[90dvh] overflow-y-auto">
                <DialogHeader>
                    <DialogTitle className="flex items-center gap-2">
                        {t('plan.exercise_swap.title')}
                    </DialogTitle>
                    <DialogDescription>
                        <Trans
                            i18nKey="plan.exercise_swap.description"
                            values={{ name: currentExercise.exercise.name }}
                            components={{ 1: <span className="font-medium text-foreground" /> }}
                        />
                    </DialogDescription>
                </DialogHeader>

                <div className="space-y-4">
                     {selections && <div className="space-y-2 text-sm">
                      <label className="flex items-center gap-2"><input type="checkbox" checked={broader} onChange={e=>{setBroader(e.target.checked);setSelectedExercise(null)}}/>{t('gear.broader')}</label>
                      {session&&currentExercise.exercise.equipment.filter(item=>item!=='bodyweight').map(item=><label className="flex items-center gap-2" key={item}><input type="checkbox" checked={excluded.includes(item)} onChange={()=>{setSelectedExercise(null);setExcluded(excluded.includes(item)?excluded.filter(tool=>tool!==item):[...excluded,item]);}}/>{t('gear.exclude',{tool:t('gear.'+item,{defaultValue:item})})}</label>)}
                      {session&&<label className="flex items-center gap-2"><input type="checkbox" checked={permanent} onChange={e=>setPermanent(e.target.checked)}/>{t('gear.permanent')}</label>}
                      <p className="text-muted-foreground">{t(broader?'gear.sameMuscle':'gear.sameMovement')}</p>
                    </div>}
                    {/* Search */}
                    <div className="relative">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                        <Input
                            placeholder={t('plan.exercise_swap.search_placeholder')}
                            value={search}
                            onChange={(e) => {setSearch(e.target.value);setSelectedExercise(null)}}
                            className="pl-9"
                        />
                    </div>

                    {/* Exercise List */}
                    <ScrollArea className="h-64 pr-4">
                        <div className="space-y-4">
                            {(['regression', 'progression', 'alternative'] as const).map((type) => {
                                const items = variationGroups[type];
                                if (items.length === 0) return null;
                                const headingKey = `plan.exercise_swap.variation_headings.${type}`;
                                return (
                                    <div key={type} className="space-y-2">
                                        <p className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">
                                            {t(headingKey)}
                                        </p>
                                        <div className="space-y-2">
                                            {items.map((variation) => {
                                                const isSelected =
                                                    variation.exercise?.id === selectedExercise?.id;
                                                return (
                                                    <button
                                                        key={variation.name}
                                                        onClick={() =>
                                                            variation.exercise && setSelectedExercise(variation.exercise)
                                                        }
                                                        disabled={!variation.exercise}
                                                        className={`w-full p-3 rounded-lg border text-left transition-all ${isSelected
                                                            ? 'border-primary bg-primary/5 ring-2 ring-primary/20'
                                                            : 'border-border hover:border-primary/50 hover:bg-muted/30'
                                                            } ${variation.exercise ? '' : 'opacity-60 cursor-not-allowed'
                                                            }`}
                                                    >
                                                        <div className="flex items-center justify-between">
                                                            <div>
                                                                <p className="font-medium">{variation.name}</p>
                                                                <p className="text-sm text-muted-foreground">
                                                                    {variation.description}
                                                                </p>
                                                            </div>
                                                            {isSelected && (
                                                                <Check className="h-5 w-5 text-primary" />
                                                            )}
                                                        </div>
                                                    </button>
                                                );
                                            })}
                                        </div>
                                    </div>
                                );
                            })}
                            {isCatalogLoading ? (
                                <p className="text-center text-muted-foreground py-8" role="status">
                                    {t('plan.exercise_swap.loading')}
                                </p>
                            ) : hasLoadError ? (
                                <p className="text-center text-destructive py-8" role="alert">
                                    {t('plan.exercise_swap.load_error')}
                                </p>
                            ) : visibleExercises.length === 0 && variationResultCount === 0 ? (
                                <p className="text-center text-muted-foreground py-8">
                                    {t('plan.exercise_swap.no_matches')}
                                </p>
                            ) : (
                                <>
                                    {visibleExercises.length > 0 && (
                                        <p className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">
                                            {isSearching
                                                ? t('plan.exercise_swap.search_results')
                                                : t('plan.exercise_swap.best_title')}
                                        </p>
                                    )}
                                    {visibleExercises.map((ex) => (
                                        <button
                                            key={ex.id}
                                            onClick={() => setSelectedExercise(ex)}
                                            className={`w-full p-3 rounded-lg border text-left transition-all ${selectedExercise?.id === ex.id
                                                ? 'border-primary bg-primary/5 ring-2 ring-primary/20'
                                                : 'border-border hover:border-primary/50 hover:bg-muted/30'
                                                }`}
                                        >
                                            <div className="flex items-center justify-between">
                                                <div>
                                                    <p className="font-medium">{getExerciseDisplayName(ex, i18n.language)}</p>
                                                    <p className="text-sm text-muted-foreground">
                                                        {ex.primaryMuscles.map((m) => m.replace(/_/g, ' ').replace(/^./,c=>c.toUpperCase())).join(', ')}
                                                    </p>
                                                </div>
                                                {selectedExercise?.id === ex.id && (
                                                    <Check className="h-5 w-5 text-primary" />
                                                )}
                                            </div>
                                            <div className="flex gap-1 mt-2 flex-wrap">
                                                {ex.equipment.map((eq) => (
                                                    <Badge key={eq} variant="outline" className="text-xs">
                                                        {t('gear.'+eq,{defaultValue:eq.replace(/_/g,' ')})}
                                                    </Badge>
                                                ))}
                                            </div>
                                        </button>
                                    ))}
                                    {(canBrowseAll || showAll) && !isSearching && (
                                        <Button
                                            variant="ghost"
                                            className="w-full"
                                            onClick={() => setShowAll((value) => !value)}
                                        >
                                            {showAll
                                                ? t('plan.exercise_swap.show_best_only')
                                                : t('plan.exercise_swap.browse_all')}
                                        </Button>
                                    )}
                                </>
                            )}
                        </div>
                    </ScrollArea>
                </div>

                <DialogFooter>
                    <Button variant="outline" onClick={resetAndClose}>
                        {t('common.cancel')}
                    </Button>
                    <Button
                        variant="gradient"
                        onClick={handleConfirm}
                        disabled={!selectedExercise}
                        className="gap-2"
                    >
                        <ArrowRight className="h-4 w-4" />
                        {t('plan.exercise_swap.swap_button')}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
