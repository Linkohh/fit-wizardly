import { Fragment, useState, useMemo } from 'react';
import { extras, expandEquipment } from '@/lib/equipmentRules';
import { Check, Trash2 } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { useWizardStore } from '@/stores/wizardStore';
import { EQUIPMENT_OPTIONS, EQUIPMENT_PRESETS } from '@/types/fitness';
import type { Equipment } from '@/types/fitness';
import { cn } from '@/lib/utils';
import { motion, AnimatePresence } from 'framer-motion';
import { useWizardForm, equipmentStepSchema } from '@/hooks/useWizardForm';
import { FormError } from '@/components/ui/form-error';
import { useTranslation } from 'react-i18next';

export function EquipmentStep() {
  const { t } = useTranslation();
  const { selections, setEquipment } = useWizardStore();

  // React Hook Form integration with Zustand sync
  const {
    watch,
    setValue,
    formState: { errors },
    trigger,
  } = useWizardForm({
    schema: equipmentStepSchema,
    defaultValues: {
      equipment: selections.equipment as string[],
    },
    onSync: (values) => {
      if (values.equipment !== undefined) setEquipment(values.equipment as Equipment[]);
    },
  });

  // Watch equipment for reactive updates
  const watchedEquipment = watch('equipment') || [];

  const [expanded, setExpanded] = useState<Equipment | null>(null);
  // Toggle equipment selection
  const toggleEquipment = (id: Equipment) => {
    const current = watchedEquipment;
    if (id === 'machines' || id === 'cables' || id === 'bench') {
      setExpanded(current.includes(id) ? null : id);
      const group: string[] = expandEquipment([id]);
      const remaining = current.filter((item) => !group.includes(item));
      setValue('equipment', current.includes(id) ? remaining : [...remaining, id]);
      void trigger('equipment');
      return;
    }
    const newEquipment = current.includes(id) ? current.filter((e) => e !== id) : [...current, id];
    setValue('equipment', newEquipment);
    trigger('equipment'); // Trigger validation after change
  };

  const applyPreset = (preset: Equipment[]) => {
    setExpanded(null);
    setValue('equipment', expandEquipment(preset));
    trigger('equipment');
  };

  return (
    <div className="space-y-6">
      <div className="text-center">
        <h2 className="text-2xl font-bold text-foreground">{t('wizard.equipment.title')}</h2>
        <p className="text-muted-foreground mt-1">{t('wizard.equipment.subtitle')}</p>
      </div>

      {/* Presets and Clear */}
      <div className="space-y-2">
        <p className="text-sm font-medium text-muted-foreground">{t('wizard.equipment.quick_presets')}</p>
        <div className="flex flex-wrap gap-2">
          <AnimatePresence>
            {watchedEquipment.length > 0 && (
              <motion.div
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.8 }}
              >
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button
                      variant="outline"
                      size="sm"
                      className="touch-target border-destructive/50 text-destructive hover:bg-destructive/10"
                    >
                      <Trash2 className="h-4 w-4 mr-2" />
                      {t('wizard.equipment.clear_all')}
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>{t('common.are_you_sure') || 'Are you sure?'}</AlertDialogTitle>
                      <AlertDialogDescription>
                        {t('wizard.equipment.clear_confirm') || 'This will remove all selected equipment.'}
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>{t('common.cancel') || 'Cancel'}</AlertDialogCancel>
                      <AlertDialogAction
                        onClick={() => {
                          setValue('equipment', []);
                          trigger('equipment');
                        }}
                        className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                      >
                        {t('common.clear') || 'Clear'}
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              </motion.div>
            )}
          </AnimatePresence>
          {EQUIPMENT_PRESETS.map((preset) => (
            <PresetButton
              key={preset.name}
              preset={preset}
              currentEquipment={watchedEquipment}
              onApply={() => applyPreset(preset.equipment)}
            />
          ))}
        </div>
      </div>

      {/* Equipment Grid */}
      <div
        className="grid grid-cols-2 sm:grid-cols-3 gap-3"
        role="group"
        aria-label="Equipment selection"
        aria-describedby={errors.equipment ? 'equipment-error' : undefined}
      >
        {EQUIPMENT_OPTIONS.map((item) => {
          const isSelected = watchedEquipment.includes(item.id);

          return (
            <Fragment key={item.id}>
              <motion.button
                onClick={() => toggleEquipment(item.id)}
                className="touch-target focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 rounded-lg"
                aria-pressed={isSelected}
                aria-label={`${t('gear.' + item.id, { defaultValue: item.name })}${isSelected ? t('wizard.equipment.selected') : ''}`}
                whileTap={{ scale: 0.97 }}
              >
                <Card
                  className={cn(
                    'relative h-full transition-all duration-200 hover:shadow-md',
                    isSelected
                      ? 'border-primary ring-2 ring-primary/20 bg-primary/5'
                      : 'border-border hover:border-primary/50'
                  )}
                >
                  <CardContent className="p-4 flex flex-col items-center text-center gap-2">
                    <span className="text-3xl" role="img" aria-hidden="true">
                      {item.icon}
                    </span>
                    <span
                      className={cn('text-sm font-medium', isSelected ? 'text-primary' : 'text-foreground')}
                    >
                      {t('gear.' + item.id, { defaultValue: item.name })}
                    </span>
                    <AnimatePresence>
                      {isSelected && (
                        <motion.div
                          initial={{ scale: 0, rotate: -180 }}
                          animate={{ scale: 1, rotate: 0 }}
                          exit={{ scale: 0, rotate: 180 }}
                          transition={{ type: 'spring', stiffness: 500, damping: 15 }}
                          className="absolute top-2 right-2 h-5 w-5 rounded-full bg-primary flex items-center justify-center"
                          aria-hidden="true"
                        >
                          <Check className="h-3 w-3 text-primary-foreground" />
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </CardContent>
                </Card>
              </motion.button>
              {isSelected && expandEquipment([item.id]).length > 1 && (
                <details
                  open={expanded === item.id}
                  onToggle={(event) => {
                    if (event.currentTarget.open) setExpanded(item.id);
                    else setExpanded((value) => (value === item.id ? null : value));
                  }}
                  className="col-span-full rounded-xl border px-3"
                >
                  <summary className="cursor-pointer py-3 text-sm font-semibold">
                    {t('gear.' + item.id)} · {t('gear.stations')}
                  </summary>
                  <div className="flex flex-wrap gap-2 pb-3">
                    {expandEquipment([item.id])
                      .slice(1)
                      .map((option) => (
                        <Button
                          type="button"
                          key={option}
                          size="sm"
                          variant={watchedEquipment.includes(option) ? 'default' : 'outline'}
                          aria-pressed={watchedEquipment.includes(option)}
                          onClick={() => toggleEquipment(option)}
                        >
                          {watchedEquipment.includes(option) && (
                            <Check aria-hidden="true" className="size-4" />
                          )}
                          {t('gear.' + option)}
                        </Button>
                      ))}
                  </div>
                </details>
              )}
            </Fragment>
          );
        })}
      </div>

      {/* Validation error */}
      <FormError error={errors.equipment?.message} />

      {/* Selection count */}
      <p className="text-center text-sm text-muted-foreground">
        <AnimatePresence mode="popLayout">
          <motion.span
            key={watchedEquipment.length}
            initial={{ y: -8, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 8, opacity: 0 }}
            transition={{ duration: 0.15 }}
          >
            {t('wizard.equipment.count', {
              count: watchedEquipment.filter((tool) => !extras.some((extra) => tool === extra)).length,
            })}
          </motion.span>
        </AnimatePresence>
      </p>
    </div>
  );
}

// Memoized button to prevent re-calculating JSON on every parent render
function PresetButton({
  preset,
  currentEquipment,
  onApply,
}: {
  preset: { name: string; equipment: Equipment[] };
  currentEquipment: string[];
  onApply: () => void;
}) {
  const isActive = useMemo(() => {
    return (
      JSON.stringify([...currentEquipment].sort()) ===
      JSON.stringify(expandEquipment(preset.equipment).sort())
    );
  }, [currentEquipment, preset.equipment]);

  return (
    <Button
      variant="outline"
      size="sm"
      onClick={onApply}
      className={cn('touch-target', isActive ? 'border-primary bg-primary/10 text-primary' : '')}
    >
      {preset.name}
    </Button>
  );
}