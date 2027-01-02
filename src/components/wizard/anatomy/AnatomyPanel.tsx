import { useCallback, useMemo } from 'react';
import { ExerciseSuggestions } from '@/components/wizard/ExerciseSuggestions';
import { useWizardStore } from '@/stores/wizardStore';
import { useWizardForm, anatomyStepSchema } from '@/hooks/useWizardForm';
import { FormError } from '@/components/ui/form-error';
import { MuscleSelector } from '@/features/mcl';
import { formatIdentifierLabel } from '@/lib/displayText';
import { isAnatomy3DEnabled } from '@/lib/featureFlags';
import { isBodyLimitation, limitationHighlights } from '@/lib/limitationHighlights';
import { getMclIdsForLegacyGroup, mapLegacyToMcl, mapMclToLegacy, MCL_TO_LEGACY_MAP } from '@/lib/muscleMapping';
import { useThemeStore } from '@/stores/themeStore';
import { CONSTRAINT_OPTIONS } from '@/types/fitness';
import { useTranslation } from 'react-i18next';

const EMPTY_TARGET_MUSCLES: string[] = [];

// Phones stack the selected list under the map and let it grow, so the shell has no fixed height
// below the 768px breakpoint where the list becomes a side column.
const SHELL_HEIGHT = 'h-auto md:h-[600px]';

function getCanvasSelectionIds(muscleId: string) {
    const group = MCL_TO_LEGACY_MAP[muscleId];
    return group ? getMclIdsForLegacyGroup(group) : undefined;
}

export function AnatomyPanel() {
    const { t } = useTranslation();
    const { selections, setTargetMuscles } = useWizardStore();
    const themeMode = useThemeStore((state) => state.mode);

    // React Hook Form integration with Zustand sync
    const { watch, setValue, formState: { errors }, trigger } = useWizardForm({
        schema: anatomyStepSchema,
        defaultValues: {
            targetMuscles: selections.targetMuscles,
        },
        onSync: (values) => {
            if (values.targetMuscles !== undefined) setTargetMuscles(values.targetMuscles);
        },
    });

    // Watch target muscles for reactive updates
    const watchedTargetMuscles = watch('targetMuscles') ?? EMPTY_TARGET_MUSCLES;

    // Map Legacy Groups to MCL IDs for visualization
    const selectedMclIds = useMemo(() => mapLegacyToMcl(watchedTargetMuscles), [watchedTargetMuscles]);

    // Amber around the joints named in the limitations step. A picked muscle keeps its own colour.
    const nearLimitation = t('wizard.anatomy.near_limitation', 'Near a limitation');
    const limitationMarks = useMemo(
        () => limitationHighlights(selections.constraints, nearLimitation)
            .filter((mark) => !selectedMclIds.includes(mark.muscleId)),
        [selections.constraints, nearLimitation, selectedMclIds],
    );
    const limitationNames = CONSTRAINT_OPTIONS
        .filter((option) => isBodyLimitation(option.id) && selections.constraints.includes(option.id))
        .map((option) => option.name);

    // Handle selection from MCL
    const handleSelectionChange = useCallback((newMclIds: string[]) => {
        // Map back to legacy groups
        const newGroups = mapMclToLegacy(newMclIds);

        setValue('targetMuscles', newGroups, { shouldValidate: true, shouldDirty: true });
        // Trigger validation immediately
        trigger('targetMuscles');

        // Update store directly for immediate feedback if needed (optional, handled by onSync usually)
        setTargetMuscles(newGroups);
    }, [setValue, setTargetMuscles, trigger]);

    const selectedTargetLabels = watchedTargetMuscles.map((muscle) => formatIdentifierLabel(muscle));
    const selectedEquipmentLabels = selections.equipment.map((equipment) => formatIdentifierLabel(equipment));
    const selectedEquipmentText = selectedEquipmentLabels.length > 0
        ? selectedEquipmentLabels.join(' · ')
        : t('wizard.anatomy.equipment_empty', 'No equipment selected yet');

    return (
        <div className="w-full space-y-6">
            <div className="flex flex-col space-y-2">
                <FormError error={errors.targetMuscles?.message} />
            </div>

            <div className="mx-auto w-full max-w-[1120px]">
                {limitationNames.length > 0 && (
                    <p data-testid="limitation-note" className="mb-3 flex items-start gap-2 text-sm text-muted-foreground">
                        <span aria-hidden="true" className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full bg-amber-500" />
                        <span>
                            {t('wizard.anatomy.limitation_note', 'Amber marks muscles near')}: {limitationNames.join(' · ')}
                        </span>
                    </p>
                )}
                <div
                    data-testid="anatomy-selector-shell"
                    className={`w-full ${SHELL_HEIGHT} rounded-[1.75rem] overflow-hidden surface-premium-strong surface-premium-stroke`}
                >
                    <MuscleSelector
                        selectedMuscles={selectedMclIds}
                        highlightedMuscles={limitationMarks}
                        onSelectionChange={handleSelectionChange}
                        getCanvasSelectionIds={getCanvasSelectionIds}
                        showPresets={true}
                        showInfoPanel={true}
                        showSelectionSidebar={true}
                        showSideView
                        enableTouchPreview
                        mobileSelectionLayout="flow"
                        showLegend={false}
                        headerControlsMode="embedded"
                        renderMode={isAnatomy3DEnabled() ? '3d' : '2d'}
                        theme={themeMode}
                        height="100%"
                        className="w-full bg-transparent"
                    />
                </div>
            </div>

            <section
                data-testid="anatomy-support-grid"
                className="mx-auto grid w-full max-w-[1120px] gap-4 lg:grid-cols-3"
            >
                <div className="rounded-[1.5rem] border border-border/60 bg-background/18 p-5 backdrop-blur-xl md:bg-background/30">
                    <div>
                        <p className="text-xs font-semibold uppercase tracking-[0.22em] text-primary/70">
                            {t('wizard.anatomy.selected_title', 'Selected focus')}
                        </p>
                        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                            {watchedTargetMuscles.length > 0
                                ? t('wizard.anatomy.selected_count', '{{count}} muscle groups selected', { count: watchedTargetMuscles.length })
                                : t('wizard.anatomy.selected_empty', 'Choose at least one focus area to shape the split.')}
                        </p>
                    </div>

                    <div className="mt-4 flex flex-wrap gap-2">
                        {selectedTargetLabels.length > 0 ? (
                            selectedTargetLabels.map((label) => (
                                <span
                                    key={label}
                                    className="rounded-full border border-primary/20 bg-primary/10 px-3 py-1 text-sm text-primary"
                                >
                                    {label}
                                </span>
                            ))
                        ) : (
                            <span className="text-sm text-muted-foreground">
                                {t('wizard.anatomy.selected_empty', 'Choose at least one focus area to shape the split.')}
                            </span>
                        )}
                    </div>
                </div>

                <div className="rounded-[1.5rem] border border-border/60 bg-background/14 p-5 backdrop-blur-xl md:bg-background/24">
                    <p className="text-xs font-semibold uppercase tracking-[0.22em] text-primary/70">
                        {t('wizard.anatomy.equipment_title', 'Available tools')}
                    </p>
                    <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                        {selectedEquipmentText}
                    </p>
                </div>

                <div className="rounded-[1.5rem] border border-border/60 bg-background/14 p-5 backdrop-blur-xl md:bg-background/24">
                    <p className="text-xs font-semibold uppercase tracking-[0.22em] text-primary/70">
                        {t('wizard.anatomy.coaching_note_title', 'Coach note')}
                    </p>
                    <p className="mt-3 max-w-[50ch] text-sm leading-relaxed text-muted-foreground">
                        {t('wizard.anatomy.coaching_note_copy', 'Your selections here drive exercise choice, weekly volume, and how each day in the split is balanced.')}
                    </p>
                </div>
            </section>

            {watchedTargetMuscles.length > 0 && selections.equipment.length > 0 && (
                <ExerciseSuggestions
                    muscles={watchedTargetMuscles}
                    equipment={selections.equipment}
                    experienceLevel={selections.experienceLevel}
                    className="mx-auto mt-6 max-w-[1120px]"
                />
            )}
        </div>
    );
}
