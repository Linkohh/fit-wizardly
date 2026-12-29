import { ArrowLeft, ArrowRight, Loader2, RotateCcw } from 'lucide-react';
import { useTranslation } from 'react-i18next';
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
} from "@/components/ui/alert-dialog";
import { useToast } from '@/hooks/use-toast';

interface WizardNavigationProps {
  canGoBack: boolean;
  canGoForward: boolean;
  isLastStep: boolean;
  isGenerating?: boolean;
  onBack: () => void;
  onNext: () => void;
  onGenerate?: () => void;
  onStartOver: () => void;
  validationMessage?: string;
}

export function WizardNavigation({
  canGoBack,
  canGoForward,
  isLastStep,
  isGenerating = false,
  onBack,
  onNext,
  onGenerate,
  onStartOver,
  validationMessage,
}: WizardNavigationProps) {
  const { t } = useTranslation();
  const { toast } = useToast();

  return (
    <div className="w-full space-y-4 md:space-y-4 fixed bottom-[var(--app-shell-bottom-nav-offset,0px)] left-[var(--app-shell-nav-leading,0px)] right-[var(--app-shell-nav-trailing,0px)] p-4 safe-area-bottom bg-background/95 backdrop-blur border-t z-50 md:static md:bg-transparent md:border-none md:p-0 md:z-auto">
      {validationMessage && (
        <p className="text-sm text-destructive text-center" role="alert">
          {validationMessage}
        </p>
      )}

      <div className="flex items-center justify-between gap-4">
        {/* Left: Start Over (Always visible as anchor) */}
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button
              variant="ghost"
              size="sm"
              className="text-muted-foreground hover:text-destructive h-10 px-3 -ml-2"
              aria-label={t('wizard.start_over.button', 'Start Over')}
            >
              <RotateCcw className="h-4 w-4 mr-2" />
              <span className="hidden sm:inline">{t('wizard.start_over.button', 'Start Over')}</span>
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent className="glass-static border-white/10">
            <AlertDialogHeader>
              <div className="flex items-center gap-2">
                <RotateCcw className="h-5 w-5 text-destructive" />
                <AlertDialogTitle className="text-xl">{t('wizard.start_over.title', 'Start Over?')}</AlertDialogTitle>
              </div>
              <AlertDialogDescription className="text-base text-muted-foreground pt-2">
                {t('wizard.start_over.description', 'This will clear all your current selections (Goal, Equipment, Muscles) and return you to the beginning.')}
                <br /><br />
                {t('wizard.start_over.question', 'Are you sure you want to continue?')}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter className="mt-4">
              <AlertDialogCancel className="hover:bg-white/10">{t('wizard.start_over.cancel', 'Cancel')}</AlertDialogCancel>
              <AlertDialogAction
                onClick={() => {
                  onStartOver();
                  toast({
                    title: t('wizard.start_over.toast_title', 'Wizard Reset'),
                    description: t('wizard.start_over.toast_description', 'Ready for a fresh start! 🚀'),
                  });
                }}
                className="bg-destructive text-destructive-foreground hover:bg-destructive/90 px-6 font-semibold"
              >
                {t('wizard.start_over.confirm', 'Yes, Start Over')}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        {/* Right: Navigation Group (Back + Next) */}
        <div className="flex items-center gap-2 md:gap-4">
          {canGoBack && (
            <Button
              variant="ghost"
              onClick={onBack}
              disabled={!canGoBack}
              className="touch-target flex items-center gap-2"
              aria-label={t('wizard.navigation.back')}
            >
              <ArrowLeft className="h-4 w-4" />
              <span className="hidden sm:inline">{t('wizard.navigation.back')}</span>
            </Button>
          )}

          {isLastStep ? (
            <Button
              variant="gradient"
              onClick={onGenerate}
              disabled={!canGoForward || isGenerating}
              className="touch-target flex items-center gap-2 px-8"
              aria-label={t('wizard.navigation.generate')}
            >
              {isGenerating ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>{t('common.loading')}</span>
                </>
              ) : (
                <>
                  <span>{t('wizard.navigation.generate')}</span>
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </Button>
          ) : (
            <Button
              variant="gradient"
              onClick={onNext}
              disabled={!canGoForward}
              className="touch-target flex items-center gap-2"
              aria-label={t('wizard.navigation.next')}
            >
              <span className="hidden sm:inline">{t('wizard.navigation.next')}</span>
              <ArrowRight className="h-4 w-4" />
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
