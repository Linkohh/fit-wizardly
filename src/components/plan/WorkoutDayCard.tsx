import {checkedExercise} from '@/lib/equipmentRules';
import { cn } from '@/lib/utils';
import { useRef, useState, type DragEvent } from 'react';
import { getAvailableExercise3D } from '@/features/exercise-3d/availability';
import { Exercise3DMistakeChips } from '@/features/exercise-3d/components/Exercise3DMistakeChips';
import { Exercise3DSheet, type Exercise3DTarget } from '@/features/exercise-3d/components/Exercise3DSheet';
import {EquipmentChecklist,ExerciseSetup} from './ExerciseSetup';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { PlayCircle, AlertTriangle, Lightbulb, ArrowLeftRight, Box, Copy, GripVertical, ArrowUp, ArrowDown } from 'lucide-react';
import { RightClickMenu, type MenuAction } from '@/components/common/RightClickMenu';
import { copyText } from '@/lib/copyText';
import { exerciseBlocks } from '@/lib/workoutOrder';
import { usePlanStore } from '@/stores/planStore';
import { ExerciseQuickStats } from '@/components/plan/ExerciseQuickStats';
import type { Plan, ExercisePrescription, Constraint } from '@/types/fitness';
import { MUSCLE_DATA } from '@/types/fitness';
import { useTranslation } from 'react-i18next';
import { getExerciseDisplayName } from '@/lib/exerciseDisplay';

const getMuscleGroupColor = (muscle?: string): string => {
  const colors: Record<string, string> = {
    chest: 'hsl(0 72% 51%)',
    back: 'hsl(25 95% 53%)',
    shoulders: 'hsl(45 93% 47%)',
    arms: 'hsl(142 71% 45%)',
    core: 'hsl(217 91% 60%)',
    legs: 'hsl(270 91% 65%)',
    glutes: 'hsl(330 90% 65%)',
    calves: 'hsl(180 80% 50%)',
  };
  return colors[muscle?.toLowerCase() ?? ''] ?? 'hsl(var(--primary))';
};

interface WorkoutDayCardProps {
    day: Plan['workoutDays'][0];
    selections?: Plan['selections'];
    planId: string;
    onSwap: (target: { dayIndex: number; exerciseIndex: number; exercise: ExercisePrescription }) => void;
}

const getMuscleLabel = (id: string) => MUSCLE_DATA.find(m => m.id === id)?.name || id;

export function WorkoutDayCard({ day, planId, onSwap,selections }: WorkoutDayCardProps) {
    const { t, i18n } = useTranslation();
    const navigate = useNavigate();

    const [target3d, setTarget3d] = useState<Exercise3DTarget | null>(null);

    const primaryMuscle = day.focusTags?.[0];

    const copy = (text: string) => void copyText(text, t('menu.copied'), t('menu.copy_failed'));
    const describe = (ex: ExercisePrescription) =>
        [
            getExerciseDisplayName(ex.exercise, i18n.language),
            t('plan.workout_day.sets', { count: ex.sets }),
            t('plan.workout_day.reps', { range: ex.reps }),
            t('plan.workout_day.rir', { count: ex.rir }),
            t('plan.workout_day.rest', { seconds: ex.restSeconds }),
        ].join(', ');
    // Reordering waits while this day's workout is under way.
    const training = usePlanStore(
        (state) => state.activeWorkout?.planId === planId && state.activeWorkout.dayIndex === day.dayIndex,
    );
    const moveExerciseBlock = usePlanStore((state) => state.moveExerciseBlock);
    const blocks = exerciseBlocks(day.exercises);
    const canReorder = !training && blocks.length > 1;
    const move = (from: number, to: number) => moveExerciseBlock(planId, day.dayIndex, from, to);
    // The block being dragged over, to show where a drop would land.
    const [dropAt, setDropAt] = useState<number | null>(null);
    // Kept here: Android's drag and drop hands a drop target plain text and nothing else.
    const dragged = useRef<number | null>(null);

    const startDrag = (event: DragEvent<HTMLElement>, index: number) => {
        dragged.current = index;
        // Text for other apps.
        event.dataTransfer.setData('text/plain', blocks[index].map(describe).join('\n'));
        const row = event.currentTarget.closest('[data-exercise-block]');
        if (row) event.dataTransfer.setDragImage(row, 0, 0);
    };
    const overBlock = (event: DragEvent<HTMLElement>, index: number) => {
        if (!canReorder || dragged.current === null) return;
        event.preventDefault();
        setDropAt(index);
    };
    const dropOnBlock = (event: DragEvent<HTMLElement>, index: number) => {
        const from = dragged.current;
        endDrag();
        if (!canReorder || from === null) return;
        event.preventDefault();
        move(from, index);
    };
    const endDrag = () => {
        dragged.current = null;
        setDropAt(null);
    };

    const dayMenu: MenuAction[] = day.exercises.length
        ? [
              {
                  label: t('plan.workout_day.start_workout'),
                  icon: PlayCircle,
                  run: () => navigate(`/workout/${planId}/${day.dayIndex}`),
              },
              {
                  label: t('menu.copy_workout'),
                  icon: Copy,
                  run: () => copy([day.name, ...day.exercises.map(describe)].join('\n')),
              },
          ]
        : [];

    return (
        <RightClickMenu actions={dayMenu}>
        <Card
            className="@container card-interactive hover:shadow-lg transition-shadow hover:border-primary/30 border-l-2"
            style={{ borderLeftColor: getMuscleGroupColor(primaryMuscle) }}
        >
            <CardHeader className="bg-gradient-to-r from-primary/10 to-transparent rounded-t-lg">
                {/* Beside another pane the card is narrow; the button then takes its own line. */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <CardTitle className="text-primary font-display">{day.name}</CardTitle>
                    <Button
                        variant="gradient"
                        size="sm"
                        className="gap-2"
                        disabled={!day.exercises.length} onClick={() => navigate(`/workout/${planId}/${day.dayIndex}`)}
                    >
                        <PlayCircle className="h-4 w-4" />
                        {t('plan.workout_day.start_workout')}
                    </Button>
                </div>
            </CardHeader>
            <CardContent>
                <EquipmentChecklist items={day.exercises}/>
                {!day.exercises.length && <p role="status">{t('gear.noMatch')}</p>}
                {(day.warmUp?.length || day.coolDown?.length) && (
                    <div className="mb-4 space-y-3">
                        {day.warmUp?.length ? (
                            <div>
                                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                                    {t('plan.workout_day.warm_up', 'Warm-up')}
                                </p>
                                <ul className="mt-1 space-y-1 text-sm text-muted-foreground">
                                    {day.warmUp.map((item: string, index: number) => (
                                        <li key={index} className="flex items-start gap-2">
                                            <span className="text-primary">•</span>
                                            <span>{item}</span>
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        ) : null}
                        {day.coolDown?.length ? (
                            <div>
                                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                                    {t('plan.workout_day.cool_down', 'Cool-down')}
                                </p>
                                <ul className="mt-1 space-y-1 text-sm text-muted-foreground">
                                    {day.coolDown.map((item: string, index: number) => (
                                        <li key={index} className="flex items-start gap-2">
                                            <span className="text-primary">•</span>
                                            <span>{item}</span>
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        ) : null}
                    </div>
                )}
                <div className="divide-y">
                    <div className="space-y-4">
                        {(() => {
                            const groupedExercises = blocks.map((exercises) => ({
                                exercises,
                                isSuperset: !!exercises[0].supersetGroup && exercises.length > 1,
                            }));

                            // 2. Render groups
                            return groupedExercises.map((group, groupIndex) => (
                                <div
                                    key={group.exercises[0].exercise.id}
                                    data-exercise-block=""
                                    onDragOver={(event) => overBlock(event, groupIndex)}
                                    onDragLeave={() => setDropAt(null)}
                                    onDrop={(event) => dropOnBlock(event, groupIndex)}
                                    className={cn(
                                        group.isSuperset && "relative pl-6 border-l-4 border-l-primary/30 py-2 my-2 bg-gradient-to-r from-primary/5 to-transparent rounded-r-lg",
                                        dropAt === groupIndex && "rounded-lg outline outline-2 outline-dashed outline-primary/70",
                                    )}
                                >
                                    {group.isSuperset && (
                                        <div className="absolute left-[-14px] top-1/2 -translate-y-1/2 bg-background border-2 border-primary/30 text-primary rounded-full p-1 z-10">
                                            <ArrowLeftRight className="h-4 w-4 rotate-90" />
                                        </div>
                                    )}
                                    {group.isSuperset && (
                                        <div className="text-xs font-semibold text-primary uppercase tracking-widest mb-2 pl-2">
                                            Superset {group.exercises[0].supersetGroup}
                                        </div>
                                    )}

                                    <div className={group.isSuperset ? "space-y-4" : ""}>
                                        {group.exercises.map((ex, i) => {
                                            // Find original index for actions
                                            const originalIndex = day.exercises.findIndex(e => e === ex); // Identity check usually fine for mapped objs

                                            const hasCues = ex.exercise.cues && ex.exercise.cues.length > 0;
                                            const hasContraindications = ex.exercise.contraindications && ex.exercise.contraindications.length > 0;
                                            const form3d = getAvailableExercise3D(ex.exercise);
                                            const hasMistakes = Boolean(form3d?.motion.mistakes.length);

                                            const exerciseMenu: MenuAction[] = [
                                                {
                                                    label: t('plan.workout_day.swap'),
                                                    icon: ArrowLeftRight,
                                                    run: () => onSwap({ dayIndex: day.dayIndex, exerciseIndex: originalIndex, exercise: ex }),
                                                },
                                                ...(form3d
                                                    ? [{ label: t('exerciseGuide.form3d'), icon: Box, run: () => setTarget3d({ exercise: ex.exercise }) }]
                                                    : []),
                                                ...(canReorder && i === 0 && groupIndex > 0
                                                    ? [{ label: t('menu.move_up'), icon: ArrowUp, run: () => move(groupIndex, groupIndex - 1) }]
                                                    : []),
                                                ...(canReorder && i === 0 && groupIndex < blocks.length - 1
                                                    ? [{ label: t('menu.move_down'), icon: ArrowDown, run: () => move(groupIndex, groupIndex + 1) }]
                                                    : []),
                                                {
                                                    label: t('menu.copy_name'),
                                                    icon: Copy,
                                                    run: () => copy(getExerciseDisplayName(ex.exercise, i18n.language)),
                                                },
                                            ];

                                            return (
                                                <RightClickMenu key={ex.exercise.id} actions={exerciseMenu}>
                                                <Collapsible className="py-2">
                                                    <div className="flex flex-col @md:flex-row @md:items-center justify-between gap-2">
                                                        <div className="flex items-start gap-2">
                                                            {/* One handle for a whole superset. */}
                                                            {i === 0 && blocks.length > 1 && (
                                                                <button
                                                                    type="button"
                                                                    draggable
                                                                    aria-label={t('menu.reorder', { name: getExerciseDisplayName(ex.exercise, i18n.language) })}
                                                                    className="-ml-2 flex h-9 w-7 shrink-0 cursor-grab select-none [-webkit-touch-callout:none] items-center justify-center rounded-md text-muted-foreground/70 hover:bg-muted hover:text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring active:cursor-grabbing"
                                                                    onDragStart={(event) => startDrag(event, groupIndex)}
                                                                    onDragEnd={endDrag}
                                                                    // A finger held here drags the row; the menu and text selection stay out of it.
                                                                    onPointerDown={(event) => {
                                                                        if (event.pointerType !== 'mouse') event.stopPropagation();
                                                                    }}
                                                                    onContextMenu={(event) => {
                                                                        if ((event.nativeEvent as PointerEvent).pointerType !== 'touch') return;
                                                                        event.preventDefault();
                                                                        event.stopPropagation();
                                                                    }}
                                                                    onKeyDown={(event) => {
                                                                        const step = event.key === 'ArrowUp' ? -1 : event.key === 'ArrowDown' ? 1 : 0;
                                                                        if (!step) return;
                                                                        event.preventDefault();
                                                                        if (canReorder) move(groupIndex, groupIndex + step);
                                                                    }}
                                                                >
                                                                    <GripVertical aria-hidden="true" className="h-4 w-4" />
                                                                </button>
                                                            )}
                                                            <div className="flex-1">
                                                                <div className="flex items-center gap-2">
                                                                    <p className="font-medium">{getExerciseDisplayName(ex.exercise, i18n.language)}</p>

                                                                    {/* Contraindication warning badge */}
                                                                    {hasContraindications && (
                                                                        <TooltipProvider>
                                                                            <Tooltip>
                                                                                <TooltipTrigger>
                                                                                    <Badge variant="outline" className="text-warning border-warning/50 gap-1 px-1.5">
                                                                                        <AlertTriangle className="h-3 w-3" />
                                                                                    </Badge>
                                                                                </TooltipTrigger>
                                                                                <TooltipContent className="max-w-xs">
                                                                                    <p className="font-medium text-warning">{t('plan.workout_day.safety_note')}</p>
                                                                                    <p className="text-sm">
                                                                                        {t('plan.workout_day.not_suitable_for')}: {ex.exercise.contraindications.map((c: Constraint) =>
                                                                                            c.replace(/_/g, ' ')
                                                                                        ).join(', ')}
                                                                                    </p>
                                                                                </TooltipContent>
                                                                            </Tooltip>
                                                                        </TooltipProvider>
                                                                    )}
                                                                </div>
                                                                <p className="text-sm text-muted-foreground">
                                                                    {checkedExercise(ex.exercise).primaryMuscles.map(getMuscleLabel).join(', ')}
                                                                </p>
                                                                <ExerciseSetup exercise={ex.exercise} selections={selections}/>
                                                                <ExerciseQuickStats exerciseId={ex.exercise.id} />
                                                            </div>
                                                        </div>

                                                        <div className="flex items-center gap-2 flex-wrap">
                                                            <Badge className="bg-primary/10 text-primary hover:bg-primary/20">{t('plan.workout_day.sets', { count: ex.sets })}</Badge>
                                                            <Badge className="bg-secondary/10 text-secondary hover:bg-secondary/20">{t('plan.workout_day.reps', { range: ex.reps })}</Badge>
                                                            <Badge variant="outline">{t('plan.workout_day.rir', { count: ex.rir })}</Badge>
                                                            <Badge variant="outline">{t('plan.workout_day.rest', { seconds: ex.restSeconds })}</Badge>

                                                            {/* Expand cues button */}
                                                            {(hasCues || hasMistakes) && (
                                                                <CollapsibleTrigger asChild>
                                                                    <Button variant="ghost" size="sm" className="h-7 px-2 gap-1 text-muted-foreground hover:text-foreground">
                                                                        <Lightbulb className="h-3.5 w-3.5" />
                                                                        <span className="text-xs">{t('plan.workout_day.tips')}</span>
                                                                    </Button>
                                                                </CollapsibleTrigger>
                                                            )}

                                                            {form3d && (
                                                                <Button
                                                                    variant="ghost"
                                                                    size="sm"
                                                                    className="h-7 px-2 gap-1 text-muted-foreground hover:text-foreground"
                                                                    onClick={() => setTarget3d({ exercise: ex.exercise })}
                                                                >
                                                                    <Box aria-hidden="true" className="h-3.5 w-3.5" />
                                                                    <span className="text-xs">{t('exerciseGuide.form3d')}</span>
                                                                </Button>
                                                            )}

                                                            {/* Swap exercise button */}
                                                            <Button
                                                                variant="ghost"
                                                                size="sm"
                                                                className="h-7 px-2 gap-1 text-muted-foreground hover:text-foreground"
                                                                onClick={() => onSwap({ dayIndex: day.dayIndex, exerciseIndex: originalIndex, exercise: ex })}
                                                            >
                                                                <ArrowLeftRight className="h-3.5 w-3.5" />
                                                                <span className="text-xs">{t('plan.workout_day.swap')}</span>
                                                            </Button>
                                                        </div>
                                                    </div>

                                                    {/* Collapsible coaching cues */}
                                                    <CollapsibleContent className="mt-2 space-y-2">
                                                    <motion.div
                                                        initial={{ height: 0, opacity: 0 }}
                                                        animate={{ height: 'auto', opacity: 1 }}
                                                        transition={{ type: 'spring', stiffness: 300, damping: 30 }}
                                                    >
                                                        {hasCues && (
                                                            <div className="pl-0 sm:pl-4 py-2 px-3 bg-muted/30 rounded-lg border-l-2 border-primary/30">
                                                                <p className="text-xs font-medium text-primary mb-1 flex items-center gap-1">
                                                                    <Lightbulb className="h-3 w-3" />
                                                                    {t('plan.workout_day.coaching_cues')}
                                                                </p>
                                                                <ul className="text-sm text-muted-foreground space-y-1">
                                                                    {ex.exercise.cues?.map((cue: string, cueIndex: number) => (
                                                                        <li key={cueIndex} className="flex items-start gap-2">
                                                                            <span className="text-primary">•</span>
                                                                            <span>{cue}</span>
                                                                        </li>
                                                                    ))}
                                                                </ul>
                                                            </div>
                                                        )}

                                                        {form3d && (
                                                            <Exercise3DMistakeChips
                                                                mistakes={form3d.motion.mistakes}
                                                                onPick={(mistakeId) => setTarget3d({ exercise: ex.exercise, mistakeId })}
                                                            />
                                                        )}

                                                        {/* Rationale for exercise selection */}
                                                        {ex.rationale && (
                                                            <div className="pl-0 sm:pl-4 py-2 px-3 bg-accent/10 rounded-lg border-l-2 border-accent/50">
                                                                <p className="text-xs font-medium text-accent-foreground/80 mb-1">
                                                                    {t('plan.workout_day.why_exercise')}
                                                                </p>
                                                                <p className="text-sm text-muted-foreground">{ex.rationale}</p>
                                                            </div>
                                                        )}
                                                    </motion.div>
                                                    </CollapsibleContent>
                                                </Collapsible>
                                                </RightClickMenu>
                                            );
                                        })}
                                    </div>
                                </div>
                            ));
                        })()}
                    </div>
                </div>
            </CardContent>
            <Exercise3DSheet target={target3d} onClose={() => setTarget3d(null)} />
        </Card>
        </RightClickMenu>
    );
}
