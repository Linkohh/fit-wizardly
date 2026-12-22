import { useRef, type ChangeEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { motion } from 'framer-motion';
import {
    User,
    Settings,
    Volume2,
    VolumeX,
    Vibrate,
    VibrateOff,
    Dumbbell,
    Download,
    Upload,
    Shield,
    ChevronRight,
    LogOut,
    Mail,
    Smartphone
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';
import { ThemeModePill } from '@/components/theme/ThemeModePill';
import { useThemeStore } from '@/stores/themeStore';
import { usePreferencesStore } from '@/hooks/useUserPreferences';
import { useMotionPreferences } from '@/hooks/use-motion-preferences';
import { useMotionTiltStatus } from '@/hooks/use-motion-tilt-status';
import { useTrainerStore } from '@/stores/trainerStore';
import { isFeatureEnabled } from '@/lib/featureFlags';
import { usePlanStore } from '@/stores/planStore';
import { useAuthStore } from '@/stores/authStore';
import { downloadUserDataExport } from '@/lib/dataExport';
import { BackupError, restoreFromBackupFile } from '@/lib/dataImport';
import { AccountDeletionSection } from '@/components/account/AccountDeletionSection';
import { toast } from 'sonner';
import { BodyTracker } from '@/components/measurements/BodyTracker';
import { requestConsentModal } from '@/lib/consent';
import { StopCloudBackupRow } from '@/components/legal/StopCloudBackupRow';
import { AboutSupportCard } from '@/components/about/AboutSupportCard';
import { SyncStatusRow } from '@/components/sync/SyncStatusRow';
import { WorkoutRemindersCard } from '@/components/notifications/WorkoutRemindersCard';
import { RefreshExerciseDataRow } from '@/features/exercise-library/components/RefreshExerciseDataRow';
import { isNativeApp } from '@/lib/platform';
import { LAUNCH_LANGUAGES, changeLanguage, isLaunchLanguage } from '@/lib/i18n';

export function Profile() {
    const { t, i18n } = useTranslation();
    const resolvedLanguage = i18n.language?.split('-')[0];
    const currentLanguage = isLaunchLanguage(resolvedLanguage) ? resolvedLanguage : 'en';

    // Theme Store
    const mode = useThemeStore((state) => state.mode);
    const setMode = useThemeStore((state) => state.setMode);

    // Preferences Store
    const settings = usePreferencesStore((state) => state.settings);
    const updateSettings = usePreferencesStore((state) => state.updateSettings);
    const { shouldReduceMotion } = useMotionPreferences();
    const {
        status: motionTiltStatus,
        isRefreshing: isRefreshingMotionTiltStatus,
        isRequestingPermission: isRequestingMotionTiltPermission,
        requestPermission: requestMotionTiltPermission,
    } = useMotionTiltStatus();

    // Trainer Store
    const isTrainerMode = useTrainerStore((state) => state.isTrainerMode);
    const setTrainerMode = useTrainerStore((state) => state.setTrainerMode);

    // Plan/Fitness Store
    const preferredWeightUnit = usePlanStore((state) => state.preferredWeightUnit);
    const setPreferredWeightUnit = usePlanStore((state) => state.setPreferredWeightUnit);

    // Auth Store
    const user = useAuthStore((state) => state.user);
    const profile = useAuthStore((state) => state.profile);
    const signOut = useAuthStore((state) => state.signOut);
    const isTrainerAuthorized = !user || profile?.is_trainer === true;
    // Coach mode is hidden in v1 unless the coach flag is on (contract #1).
    const coachFeatureEnabled = isFeatureEnabled('coach');
    const isTrainerEnabled = coachFeatureEnabled && isTrainerAuthorized && isTrainerMode;

    const handleExportData = async () => {
        try {
            if (await downloadUserDataExport()) {
                toast.success(t('profile.export_success', 'Data exported successfully'));
            } else {
                toast.error(t('profile.export_not_saved', 'Backup not saved. Try again and choose where to keep it.'));
            }
        } catch (error) {
            console.error('Export failed:', error);
            toast.error(t('profile.export_error', 'Failed to export data'));
        }
    };

    const restoreInputRef = useRef<HTMLInputElement>(null);

    const handleRestoreFile = async (event: ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        // Clear the input so picking the same file again still fires onChange.
        event.target.value = '';
        if (!file) return;
        try {
            const { added, skipped } = await restoreFromBackupFile(file);
            const addedTotal = Object.values(added).reduce((sum, count) => sum + count, 0);
            if (addedTotal === 0) {
                toast.info(t('profile.restore_nothing_new', 'Nothing to restore: this device already has everything in the backup.'));
            } else {
                toast.success(t('profile.restore_success', {
                    defaultValue: 'Restored {{count}} items. Anything already on this device was kept ({{skipped}} skipped).',
                    count: addedTotal,
                    skipped,
                }));
            }
        } catch (error) {
            if (error instanceof BackupError) {
                const messages: Record<BackupError['code'], string> = {
                    too_large: t('profile.restore_too_large', 'That file is too large to be a FitWizard backup.'),
                    not_json: t('profile.restore_not_json', 'That file could not be read as a backup.'),
                    not_a_backup: t('profile.restore_not_a_backup', 'That file is not a FitWizard backup.'),
                    too_new: t('profile.restore_too_new', 'That backup was made by a newer version of the app. Update the app and try again.'),
                    too_old: t('profile.restore_too_old', 'That backup is too old to restore.'),
                };
                toast.error(messages[error.code]);
            } else {
                console.error('Restore failed:', error);
                toast.error(t('profile.restore_error', 'Restore failed. Nothing was changed.'));
            }
        }
    };

    const containerVariants = {
        hidden: { opacity: 0 },
        visible: {
            opacity: 1,
            transition: { staggerChildren: 0.1 }
        }
    };

    const itemVariants = {
        hidden: { opacity: 0, y: 20 },
        visible: { opacity: 1, y: 0 }
    };

    const motionTiltStatusLabel = shouldReduceMotion
        ? t('profile.motion_tilt_status_reduced', 'Reduced motion is on')
        : settings.motionTilt === false
            ? t('profile.motion_tilt_status_off', 'Off')
            : motionTiltStatus.available && motionTiltStatus.permission === 'granted'
                ? t('profile.motion_tilt_status_active', 'Active')
                : motionTiltStatus.permission === 'prompt'
                    ? t('profile.motion_tilt_status_prompt', 'Tap to enable motion tilt')
                    : motionTiltStatus.permission === 'denied' && motionTiltStatus.available
                        ? t('profile.motion_tilt_status_denied', 'Access blocked')
                        : t('profile.motion_tilt_status_unavailable', 'Unavailable on this device');

    const canRequestMotionTilt =
        motionTiltStatus.available &&
        (motionTiltStatus.permission === 'prompt' || motionTiltStatus.permission === 'denied');

    const showMotionTiltAction =
        settings.motionTilt !== false &&
        !shouldReduceMotion &&
        !isRefreshingMotionTiltStatus &&
        canRequestMotionTilt;

    return (
        <div className="min-h-screen pt-20 pb-24 px-4 bg-background">
            {/* The page already pads 16px: on phones, don't add the container's 32px on top, and tighten the cards. */}
            <div className="container max-w-2xl mx-auto space-y-6 px-0 sm:px-8 max-sm:[&_.p-6]:px-4">

                {/* Profile Header */}
                <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="flex items-center gap-4 mb-8"
                >
                    <motion.div whileHover={{ scale: 1.03 }} transition={{ type: 'spring', stiffness: 420, damping: 34 }} className="relative">
                        <div className="h-20 w-20 rounded-full bg-primary/10 flex items-center justify-center ring-4 ring-background ring-2 ring-primary/30 ring-offset-2 ring-offset-background shadow-xl overflow-hidden">
                            {user?.user_metadata?.avatar_url ? (
                                <img src={user.user_metadata.avatar_url} alt="Profile" className="h-full w-full object-cover" />
                            ) : (
                                <User className="h-10 w-10 text-primary" />
                            )}
                        </div>
                    </motion.div>
                    <div>
                        <h1 className="text-3xl font-bold">{user?.user_metadata?.full_name || 'Guest User'}</h1>
                        <p className="text-muted-foreground">{user?.email || 'Local Account'}</p>
                    </div>
                </motion.div>

                <motion.div
                    variants={containerVariants}
                    initial="hidden"
                    animate="visible"
                    className="space-y-6"
                >
                    {/* Cloud backup status (Lane E) */}
                    <motion.div variants={itemVariants}>
                        <Card className="border-border/50 shadow-sm">
                            <CardContent className="pt-6">
                                <SyncStatusRow />
                            </CardContent>
                        </Card>
                    </motion.div>

                    {/* App Settings */}
                    <motion.div variants={itemVariants}>
                        <Card className="border-border/50 shadow-sm relative overflow-hidden">
                            <div className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-primary via-secondary to-transparent" />
                            <CardHeader>
                                <CardTitle className="flex items-center gap-2 font-display">
                                    <Settings className="h-5 w-5 text-primary" />
                                    {t('profile.app_settings', 'App Settings')}
                                </CardTitle>
                            </CardHeader>
                            <CardContent className="space-y-6">

                                {/* Theme */}
                                <div className="flex items-center justify-between">
                                    <div className="space-y-0.5">
                                        <Label className="text-base">{t('profile.theme.label', 'Theme')}</Label>
                                        <p className="text-sm text-muted-foreground">
                                            {mode === 'system'
                                                ? t('profile.theme.system', 'System')
                                                : mode === 'dark'
                                                    ? t('profile.theme.dark', 'Dark')
                                                    : t('profile.theme.light', 'Light')}
                                        </p>
                                    </div>
                                    <ThemeModePill
                                        mode={mode}
                                        onChange={setMode}
                                        containerClassName="profile-theme-toggle"
                                        buttonClassName="profile-theme-button"
                                        testId="profile-theme-toggle"
                                    />
                                </div>

                                <Separator />

                                {/* Language */}
                                <div className="flex items-center justify-between">
                                    <div className="space-y-0.5">
                                        <Label htmlFor="profile-language" className="text-base">{t('profile.language.label', 'Language')}</Label>
                                        <p className="text-sm text-muted-foreground">{t('profile.language.description', 'Used for every screen in the app.')}</p>
                                    </div>
                                    <Select value={currentLanguage} onValueChange={(value) => void changeLanguage(value)}>
                                        <SelectTrigger id="profile-language" className="w-[140px]" data-testid="profile-language-select">
                                            <SelectValue placeholder={t('profile.language.placeholder', 'Select language')} />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {LAUNCH_LANGUAGES.map((language) => (
                                                <SelectItem key={language.code} value={language.code}>
                                                    {language.name}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                </div>

                                <Separator />

                                {/* Sound & Haptics */}
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <div className="flex items-center justify-between">
                                        <div className="flex items-center gap-2">
                                            {settings.sounds ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4 text-muted-foreground" />}
                                            <Label htmlFor="sounds">Sound Effects</Label>
                                        </div>
                                        <Switch
                                            id="sounds"
                                            checked={settings.sounds !== false}
                                            onCheckedChange={(checked) => updateSettings({ sounds: checked, soundsExplicitlySet: true })}
                                        />
                                    </div>
                                    <div className="flex items-center justify-between">
                                        <div className="flex items-center gap-2">
                                            {settings.haptics ? <Vibrate className="h-4 w-4" /> : <VibrateOff className="h-4 w-4 text-muted-foreground" />}
                                            <Label htmlFor="haptics">Haptics</Label>
                                        </div>
                                        <Switch
                                            id="haptics"
                                            checked={settings.haptics !== false}
                                            onCheckedChange={(checked) => updateSettings({ haptics: checked })}
                                        />
                                    </div>
                                    <div className="flex items-center justify-between md:col-span-2">
                                        <div className="flex items-center gap-2">
                                            <Smartphone className={settings.motionTilt === false ? "h-4 w-4 text-muted-foreground" : "h-4 w-4"} />
                                            <div className="space-y-0.5">
                                                <Label htmlFor="motion-tilt">{t('profile.motion_tilt', 'Motion Tilt')}</Label>
                                                <p className="text-xs text-muted-foreground">
                                                    {t('profile.motion_tilt_desc', 'Enable 3D tilt effects on supported devices.')}
                                                </p>
                                            </div>
                                        </div>
                                        <Switch
                                            id="motion-tilt"
                                            checked={settings.motionTilt !== false}
                                            onCheckedChange={(checked) => updateSettings({ motionTilt: checked })}
                                        />
                                    </div>

                                    <div className="md:col-span-2 rounded-xl border border-border/60 bg-secondary/30 px-3 py-3">
                                        <div className="flex items-start justify-between gap-3">
                                            <div className="space-y-1">
                                                <p className="text-sm font-medium">
                                                    {t('profile.motion_tilt_access', 'Motion tilt access')}
                                                </p>
                                                <p className="text-xs text-muted-foreground">
                                                    {motionTiltStatusLabel}
                                                </p>
                                            </div>

                                            {showMotionTiltAction && (
                                                <Button
                                                    variant="outline"
                                                    size="sm"
                                                    onClick={() => {
                                                        void requestMotionTiltPermission();
                                                    }}
                                                    disabled={isRequestingMotionTiltPermission}
                                                    className="rounded-full"
                                                >
                                                    {isRequestingMotionTiltPermission
                                                        ? t('profile.motion_tilt_enabling', 'Enabling...')
                                                        : motionTiltStatus.permission === 'denied'
                                                            ? t('profile.motion_tilt_retry', 'Retry')
                                                            : t('profile.motion_tilt_enable', 'Enable')}
                                                </Button>
                                            )}
                                        </div>
                                    </div>
                                </div>

                            </CardContent>
                        </Card>
                    </motion.div>

                    {/* Fitness Preferences */}
                    <motion.div variants={itemVariants}>
                        <Card className="border-border/50 shadow-sm relative overflow-hidden">
                            <div className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-primary via-secondary to-transparent" />
                            <CardHeader>
                                <CardTitle className="flex items-center gap-2 font-display">
                                    <Dumbbell className="h-5 w-5 text-primary" />
                                    {t('profile.fitness_prefs', 'Fitness Preferences')}
                                </CardTitle>
                            </CardHeader>
                            <CardContent className="space-y-6">

                                {/* Weight Unit */}
                                <div className="flex items-center justify-between">
                                    <Label className="text-base">{t('profile.units.label', 'Weight Unit')}</Label>
                                    <div className="flex bg-secondary rounded-lg p-1">
                                        <Button
                                            variant={preferredWeightUnit === 'lbs' ? 'default' : 'ghost'}
                                            size="sm"
                                            onClick={() => setPreferredWeightUnit('lbs')}
                                            className="px-4"
                                        >
                                            {t('profile.units.lbs', 'LBS')}
                                        </Button>
                                        <Button
                                            variant={preferredWeightUnit === 'kg' ? 'default' : 'ghost'}
                                            size="sm"
                                            onClick={() => setPreferredWeightUnit('kg')}
                                            className="px-4"
                                        >
                                            {t('profile.units.kg', 'KG')}
                                        </Button>
                                    </div>
                                </div>

                                {/* Coach Mode */}
                                {coachFeatureEnabled && (
                                <>
                                <Separator />
                                <div className="flex items-center justify-between" data-testid="profile-coach-mode">
                                    <div className="space-y-0.5">
                                        <Label className="text-base">{t('header.trainer_mode', 'Coach Mode')}</Label>
                                        <p className="text-sm text-muted-foreground">
                                            {isTrainerAuthorized ? t('header.mobile_drawer.trainer_hint', 'Manage clients and plans') : t('profile.coach_mode_locked', 'Verified coach accounts only')}
                                        </p>
                                    </div>
                                    <Switch
                                        checked={isTrainerEnabled}
                                        disabled={!isTrainerAuthorized}
                                        onCheckedChange={setTrainerMode}
                                    />
                                </div>
                                </>
                                )}

                            </CardContent>
                        </Card>
                    </motion.div>

                    {/* Workout reminders (Lane H; native only, web push is out of scope) */}
                    {isNativeApp() && (
                        <motion.div variants={itemVariants}>
                            <WorkoutRemindersCard />
                        </motion.div>
                    )}

                    {/* Data & Privacy */}
                    <motion.div variants={itemVariants}>
                        <Card className="border-border/50 shadow-sm relative overflow-hidden">
                            <div className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-primary via-secondary to-transparent" />
                            <CardHeader>
                                <CardTitle className="flex items-center gap-2 font-display">
                                    <Shield className="h-5 w-5 text-primary" />
                                    Details
                                </CardTitle>
                            </CardHeader>
                            <CardContent className="space-y-4">

                                <Button
                                    variant="outline"
                                    className="w-full justify-between"
                                    onClick={handleExportData}
                                >
                                    <span className="flex items-center gap-2">
                                        <Download className="h-4 w-4" />
                                        Export Data (JSON)
                                    </span>
                                    <ChevronRight className="h-4 w-4 text-muted-foreground" />
                                </Button>

                                <input
                                    ref={restoreInputRef}
                                    type="file"
                                    accept="application/json,.json"
                                    className="hidden"
                                    data-testid="restore-backup-input"
                                    onChange={handleRestoreFile}
                                />
                                <Button
                                    variant="outline"
                                    className="w-full justify-between"
                                    onClick={() => restoreInputRef.current?.click()}
                                >
                                    <span className="flex items-center gap-2">
                                        <Upload className="h-4 w-4" />
                                        Restore from backup
                                    </span>
                                    <ChevronRight className="h-4 w-4 text-muted-foreground" />
                                </Button>

                                <Button
                                    variant="outline"
                                    className="w-full justify-between"
                                    onClick={requestConsentModal}
                                >
                                    <span className="flex items-center gap-2">
                                        <Shield className="h-4 w-4" />
                                        Privacy Settings
                                    </span>
                                    <ChevronRight className="h-4 w-4 text-muted-foreground" />
                                </Button>

                                <StopCloudBackupRow />

                                <RefreshExerciseDataRow />

                                <Separator />
                                <AccountDeletionSection onExportData={handleExportData} />

                            </CardContent>
                        </Card>
                    </motion.div>

                    {/* About & Support — deliberately last, below all functional settings */}
                    <motion.div variants={itemVariants}>
                        <AboutSupportCard />
                    </motion.div>

                </motion.div>

                {/* Body Measurements */}
                <motion.div variants={itemVariants}>
                    <BodyTracker />
                </motion.div>

            </div>
        </div>
    );
}
