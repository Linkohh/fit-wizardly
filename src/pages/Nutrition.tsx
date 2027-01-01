import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useNutritionStore } from "@/stores/nutritionStore";
import { Link } from "react-router-dom";
import {
    ArrowLeft, Sparkles, Settings2, ChevronLeft, Calendar as CalendarIcon,
    ChevronRight, LayoutDashboard, BarChart3, BookOpen, UtensilsCrossed, Trash2
} from "lucide-react";
import { format, parseISO, isToday as isDayToday, addDays, subDays } from "date-fns";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { ProgressRing } from "@/components/ui/ProgressRing";
import { HydrationTracker } from "@/components/nutrition/HydrationTracker";
import { FoodLogger, type FoodLoggerHandle } from "@/components/nutrition/FoodLogger";
import { NutritionInsights } from "@/components/nutrition/NutritionInsights";
import { NutritionLearn } from "@/components/nutrition/NutritionLearn";
import { SmartRemaining } from "@/components/nutrition/SmartRemaining";
import { MealSuggestions } from "@/components/nutrition/MealSuggestions";
import { FoldableSplitPane } from "@/components/foldable/FoldableSplitPane";
import { MacroCalculator } from "@/components/nutrition/MacroCalculator";
import { getPriorityMacro } from "@/lib/nutritionUtils";
import { formatIdentifierLabel } from "@/lib/displayText";
import { showsOnscreenBack } from "@/lib/platform";
import type { MacroTargets, UserNutritionProfile } from "@/types/nutrition";
import { toast } from "sonner";
import { useHaptics } from "@/hooks/useHaptics";
import { useStoresHydrated } from "@/hooks/useStoresHydrated";
import { Button } from "@/components/ui/button";
import { NutritionSkeleton } from "@/components/nutrition/NutritionSkeleton";

export default function NutritionPage() {
    // Store Integration
    const profile = useNutritionStore((state) => state.profile);
    const targets = useNutritionStore((state) => state.targets);
    const getCurrentLog = useNutritionStore((state) => state.getCurrentLog);
    const selectedDate = useNutritionStore((state) => state.selectedDate);
    const changeDate = useNutritionStore((state) => state.changeDate);
    const setProfile = useNutritionStore((state) => state.setProfile);
    const logMeal = useNutritionStore((state) => state.logMeal);
    const removeMeal = useNutritionStore((state) => state.removeMeal);
    const [isEditingCalculator, setIsEditingCalculator] = useState(false);
    const { impact, notification } = useHaptics();
    const { t } = useTranslation();
    const storesHydrated = useStoresHydrated();
    const foodLoggerRef = useRef<FoodLoggerHandle>(null);
    const foodLoggerContainerRef = useRef<HTMLDivElement>(null);

    // Subscribe to the selected day's log so the page re-renders when a meal or
    // water is logged. getCurrentLog is a stable function and does not trigger renders.
    useNutritionStore((state) => state.history[state.selectedDate]);

    // Get the log for the currently selected date
    const dailyLog = getCurrentLog();

    const navigateDate = (direction: 'prev' | 'next') => {
        const current = parseISO(selectedDate);
        const newDate = direction === 'next' ? addDays(current, 1) : subDays(current, 1);
        changeDate(format(newDate, 'yyyy-MM-dd'));
    };

    const isToday = isDayToday(parseISO(selectedDate));

    const currentTotals = dailyLog.meals.reduce(
        (acc, meal) => ({
            calories: acc.calories + meal.calories,
            protein: acc.protein + meal.protein,
            carbs: acc.carbs + meal.carbs,
            fats: acc.fats + meal.fats,
        }),
        { calories: 0, protein: 0, carbs: 0, fats: 0 }
    );

    const handleSaveProfile = (newTargets: MacroTargets, newProfile: UserNutritionProfile) => {
        setProfile(newProfile, newTargets);
        setIsEditingCalculator(false);
        toast.success("Targets updated successfully");
    };

    const handleRemoveMeal = async (id: string, e: React.MouseEvent) => {
        e.stopPropagation();
        if (confirm("Are you sure you want to delete this meal?")) {
            await impact('medium');
            removeMeal(id);
            toast.success("Meal removed");
        }
    };

    // Opens the existing food logger and brings it into view. Never closes it.
    const openFoodLogger = () => {
        foodLoggerRef.current?.openLogger();
        foodLoggerContainerRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'center' });
    };

    if (!storesHydrated) {
        return <NutritionSkeleton />;
    }

    return (
        <div className="container-full py-8 space-y-8 animate-in fade-in duration-500">

            {/* Header Section */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                    {showsOnscreenBack() && (
                        <Link to="/" className="inline-flex items-center text-sm text-muted-foreground hover:text-foreground mb-2 transition-colors">
                            <ArrowLeft className="w-4 h-4 mr-1" /> Back to Dashboard
                        </Link>
                    )}
                    <h1 className="text-4xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-foreground to-foreground/50 flex items-center gap-3">
                        Nutrition Center <Sparkles className="w-6 h-6 text-yellow-500 animate-pulse" />
                    </h1>
                    <p className="text-muted-foreground mt-2 max-w-2xl">
                        Fuel your performance with precision. Track macros, hydration, and get personalized meal recommendations based on your goal.
                    </p>
                    {targets && !isEditingCalculator && (
                        <button
                            onClick={() => setIsEditingCalculator(true)}
                            className="inline-flex items-center gap-2 px-4 py-2 mt-3 text-sm font-medium rounded-xl bg-muted/50 border border-border hover:bg-muted hover:border-ring/20 transition-all text-muted-foreground hover:text-foreground"
                        >
                            <Settings2 className="w-4 h-4" />
                            Edit Goals
                        </button>
                    )}
                </div>

                {/* Date Navigation */}
                <div className="flex items-center bg-muted/50 rounded-xl p-1 border border-border self-start md:self-center">
                    <button onClick={() => navigateDate('prev')} aria-label={t('nutrition.previous_day', 'Previous day')} className="p-2 hover:bg-muted rounded-lg text-muted-foreground hover:text-foreground transition-colors">
                        <ChevronLeft className="w-5 h-5" />
                    </button>
                    <div className="flex items-center gap-2 px-4 py-2 min-w-[140px] justify-center font-medium">
                        <CalendarIcon className="w-4 h-4 text-primary" />
                        <span>{isToday ? 'Today' : format(parseISO(selectedDate), 'MMM d, yyyy')}</span>
                    </div>
                    <button onClick={() => navigateDate('next')} aria-label={t('nutrition.next_day', 'Next day')} className="p-2 hover:bg-muted rounded-lg text-muted-foreground hover:text-foreground transition-colors">
                        <ChevronRight className="w-5 h-5" />
                    </button>
                </div>
            </div>

            {!targets || isEditingCalculator ? (
                /* Onboarding State or Edit Mode */
                /* Half open like a book, the form keeps to the right-hand page. */
                <div className="max-w-3xl mx-auto py-12 relative animate-in zoom-in-95 duration-300 book:mr-0 book:ml-auto book:max-w-none book:w-[calc(100vw-var(--fold-left)-2rem)]">
                    {isEditingCalculator && (
                        <button
                            onClick={() => setIsEditingCalculator(false)}
                            className="absolute -top-10 right-0 text-sm text-muted-foreground hover:text-foreground"
                        >
                            Cancel Editing
                        </button>
                    )}
                    <MacroCalculator onSave={handleSaveProfile} initialProfile={profile} />
                </div>
            ) : (
                /* Tabbed Dashboard State */
                <Tabs defaultValue="dashboard" className="space-y-6">
                    <TabsList className="grid w-full grid-cols-3 h-auto p-1 bg-muted/50 gap-1 rounded-xl max-w-md">
                        <TabsTrigger value="dashboard" className="py-3 rounded-lg gap-2 data-[state=active]:bg-background data-[state=active]:shadow-sm">
                            <LayoutDashboard className="w-4 h-4" /> <span className="hidden sm:inline">Dashboard</span>
                        </TabsTrigger>
                        <TabsTrigger value="insights" className="py-3 rounded-lg gap-2 data-[state=active]:bg-background data-[state=active]:shadow-sm">
                            <BarChart3 className="w-4 h-4" /> <span className="hidden sm:inline">Insights</span>
                        </TabsTrigger>
                        <TabsTrigger value="learn" className="py-3 rounded-lg gap-2 data-[state=active]:bg-background data-[state=active]:shadow-sm">
                            <BookOpen className="w-4 h-4" /> <span className="hidden sm:inline">Learn</span>
                        </TabsTrigger>
                    </TabsList>

                    <TabsContent value="dashboard">
                        {/* Half open like a book, the two columns take a page each. */}
                        <FoldableSplitPane bookOnly className="grid grid-cols-1 lg:grid-cols-3 gap-6 lg:[&>div:first-child]:col-span-2 book:[&>div:first-child]:!col-span-1" primary={
                            /* Left Column: Tracker & Hydration */
                            <div className="space-y-6">
                                {/* Daily Progress Summary */}
                                <div className="glass-card p-6 rounded-3xl">
                                    <div className="flex justify-between items-center mb-4">
                                        <h3 className="font-semibold text-lg">Daily Targets</h3>
                                        <span className="text-xs bg-muted/50 px-2 py-1 rounded-full text-muted-foreground">
                                            {dailyLog.meals.length} meals logged
                                        </span>
                                    </div>

                                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                                        <ProgressRing
                                            label="Calories"
                                            current={currentTotals.calories}
                                            target={targets.calories}
                                            color="text-white"
                                            showRemaining={true}
                                        />
                                        <ProgressRing
                                            label="Protein"
                                            current={currentTotals.protein}
                                            target={targets.protein}
                                            color="text-blue-400"
                                            unit="g"
                                            showRemaining={true}
                                        />
                                        <ProgressRing
                                            label="Carbs"
                                            current={currentTotals.carbs}
                                            target={targets.carbs}
                                            color="text-green-400"
                                            unit="g"
                                            showRemaining={true}
                                        />
                                        <ProgressRing
                                            label="Fats"
                                            current={currentTotals.fats}
                                            target={targets.fats}
                                            color="text-yellow-400"
                                            unit="g"
                                            showRemaining={true}
                                        />
                                    </div>
                                </div>

                                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                    <HydrationTracker />
                                    <div ref={foodLoggerContainerRef}>
                                        <FoodLogger
                                            ref={foodLoggerRef}
                                            onLogMeal={logMeal}
                                            dayTotal={currentTotals}
                                        />
                                    </div>
                                </div>

                                {/* Today's Log */}
                                <div className="glass-card p-6 rounded-3xl min-h-[300px]">
                                    <div className="flex justify-between items-center mb-4">
                                        <h3 className="font-semibold text-lg">Today's Log</h3>
                                    </div>

                                    {dailyLog.meals.length === 0 ? (
                                        <div
                                            data-testid="nutrition-empty-state"
                                            className="flex flex-col items-center justify-center gap-4 py-10 text-center"
                                        >
                                            <UtensilsCrossed className="h-12 w-12 text-muted-foreground" aria-hidden="true" />
                                            <p className="text-base text-foreground">
                                                {isToday
                                                    ? t('emptyStates.nutrition.message', 'Nothing logged today.')
                                                    : t('emptyStates.nutrition.message_other_day', 'Nothing logged on this day.')}
                                            </p>
                                            <Button onClick={openFoodLogger}>
                                                {t('emptyStates.nutrition.action', 'Log a meal')}
                                            </Button>
                                        </div>
                                    ) : (
                                        <div className="space-y-6">
                                            {(['breakfast', 'lunch', 'dinner', 'snack', 'pre_workout', 'post_workout'] as const).map(type => {
                                                const mealsOfType = dailyLog.meals.filter(m => m.mealType === type);
                                                if (mealsOfType.length === 0) return null;

                                                const groupCalories = mealsOfType.reduce((acc, m) => acc + m.calories, 0);
                                                const typeLabel = formatIdentifierLabel(type);

                                                return (
                                                    <div key={type} className="animate-in slide-in-from-left-4 duration-300">
                                                        <div className="flex items-center justify-between mb-2 px-1">
                                                            <div className="flex items-center gap-2">
                                                                <span className="font-semibold text-sm text-foreground/80">{typeLabel}</span>
                                                                <span className="text-xs text-muted-foreground">({groupCalories} kcal)</span>
                                                            </div>
                                                            <button
                                                                onClick={() => {
                                                                    const name = window.prompt(`Name this ${typeLabel} template:`);
                                                                    if (name) {
                                                                        useNutritionStore.getState().saveMealTemplate({
                                                                            name,
                                                                            items: mealsOfType
                                                                        });
                                                                        toast.success("Template saved!");
                                                                    }
                                                                }}
                                                                className="text-xs text-blue-500 hover:text-blue-400 flex items-center gap-1 hover:bg-blue-500/10 px-2 py-1 rounded-md transition-colors"
                                                            >
                                                                <Sparkles className="w-3 h-3" /> Save Template
                                                            </button>
                                                        </div>
                                                        <div className="space-y-2 pl-2 border-l-2 border-muted">
                                                            {mealsOfType.map((meal) => (
                                                                <div key={meal.id} className="group flex items-center justify-between p-2 rounded-lg hover:bg-muted/50 transition-all">
                                                                    <div className="flex-1">
                                                                        <div className="font-medium text-sm text-foreground">{meal.name}</div>
                                                                        <div className="text-xs text-muted-foreground truncate max-w-[200px]">
                                                                            {new Date(meal.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                                                        </div>
                                                                    </div>
                                                                    <div className="flex items-center gap-3">
                                                                        <div className="text-right">
                                                                            <div className="font-bold text-sm">{meal.calories}</div>
                                                                            <div className="text-[10px] text-muted-foreground flex gap-1 justify-end">
                                                                                <span className="text-blue-400">{meal.protein}p</span>
                                                                                <span className="text-green-400">{meal.carbs}c</span>
                                                                                <span className="text-yellow-400">{meal.fats}f</span>
                                                                            </div>
                                                                        </div>
                                                                        <button
                                                                            onClick={(e) => handleRemoveMeal(meal.id, e)}
                                                                            className="p-2 rounded-lg hover:bg-red-500/20 text-muted-foreground hover:text-red-400 transition-colors opacity-100 sm:opacity-0 sm:group-hover:opacity-100 focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-ring"
                                                                            aria-label={`Remove meal ${meal.name}`}
                                                                            title="Remove meal"
                                                                        >
                                                                            <Trash2 className="w-4 h-4" />
                                                                        </button>
                                                                    </div>
                                                                </div>
                                                            ))}
                                                        </div>
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    )}
                                </div>
                            </div>
                        } secondary={
                            /* Right Column: Calculator & Suggestions */
                            <div className="space-y-6">
                                {/* Current Goal Summary */}
                                <div className="glass-card p-6 rounded-3xl">
                                    <div className="text-sm text-muted-foreground uppercase tracking-wider mb-1">Current Goal</div>
                                    <div className="text-2xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-primary to-secondary capitalize mb-4">
                                        {profile?.goal}
                                    </div>
                                    <div className="space-y-2 text-sm">
                                        <div className="flex justify-between"><span>Calories Remaining</span> <span>{Math.max(0, targets.calories - currentTotals.calories)}</span></div>
                                        <div className="w-full bg-muted/20 h-1 rounded-full overflow-hidden">
                                            <div
                                                className="bg-primary h-full rounded-full transition-all duration-1000"
                                                style={{ width: `${Math.min(100, (currentTotals.calories / targets.calories) * 100)}%` }}
                                            />
                                        </div>
                                    </div>
                                </div>

                                <MealSuggestions
                                    goal={profile?.goal || 'maintain'}
                                    isWorkoutDay={dailyLog.isWorkoutDay}
                                />

                                <SmartRemaining
                                    remaining={{
                                        calories: Math.max(0, targets.calories - currentTotals.calories),
                                        protein: Math.max(0, targets.protein - currentTotals.protein),
                                        carbs: Math.max(0, targets.carbs - currentTotals.carbs),
                                        fats: Math.max(0, targets.fats - currentTotals.fats),
                                    }}
                                    priorityMacro={getPriorityMacro(
                                        {
                                            protein: Math.max(0, targets.protein - currentTotals.protein),
                                            carbs: Math.max(0, targets.carbs - currentTotals.carbs),
                                            fats: Math.max(0, targets.fats - currentTotals.fats),
                                        },
                                        targets
                                    )}
                                />
                            </div>

                        } />
                    </TabsContent>

                    <TabsContent value="insights">
                        <NutritionInsights />
                    </TabsContent>

                    <TabsContent value="learn">
                        <NutritionLearn />
                    </TabsContent>
                </Tabs>
            )}
        </div>
    );
}
