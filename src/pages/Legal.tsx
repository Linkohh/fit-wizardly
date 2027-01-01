import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { Link, useLocation, useSearchParams } from "react-router-dom";
import { DraftNotice, PolicySections } from "@/components/legal/PolicySections";
import { DELETE_ACCOUNT_SECTION_ID, PRIVACY_SECTIONS, TERMS_SECTIONS } from "@/components/legal/policyData";
import { BackButton } from "@/components/navigation/BackButton";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { ShieldAlert, Scale, Lock, Shield, Heart } from "lucide-react";
import { FoldableSplitPane } from "@/components/foldable/FoldableSplitPane";

const LEGAL_TABS = ['disclaimer', 'privacy', 'terms'] as const;
type LegalTab = (typeof LEGAL_TABS)[number];

function isLegalTab(value: string | null): value is LegalTab {
    return value !== null && (LEGAL_TABS as readonly string[]).includes(value);
}

/** The tab to show: the `?tab=` value, else privacy for its deletion anchor, else the disclaimer. */
function resolveTab(requestedTab: string | null, hashTarget: string): LegalTab {
    if (isLegalTab(requestedTab)) return requestedTab;
    return hashTarget === DELETE_ACCOUNT_SECTION_ID ? 'privacy' : 'disclaimer';
}

export default function LegalPage() {
    const { t } = useTranslation();
    // `?tab=privacy|terms|disclaimer` deep-links to a section (footer, shared links);
    // `#delete-account` scrolls to the deletion section (Google Play's account-deletion URL).
    const [searchParams, setSearchParams] = useSearchParams();
    const { hash } = useLocation();
    const hashTarget = decodeURIComponent(hash.replace(/^#/, ''));
    const activeTab = resolveTab(searchParams.get('tab'), hashTarget);

    useEffect(() => {
        if (!hashTarget) return;
        document.getElementById(hashTarget)?.scrollIntoView?.({ block: 'start' });
    }, [activeTab, hashTarget]);

    const handleTabChange = (value: string) => {
        if (isLegalTab(value)) {
            setSearchParams({ tab: value }, { replace: true });
        }
    };

    const triggerClassName = "py-3 data-[state=active]:bg-gradient-to-r data-[state=active]:from-primary/20 data-[state=active]:to-secondary/10 data-[state=active]:text-foreground data-[state=active]:shadow-sm rounded-lg gap-1";

    return (
        <div className="readable container max-w-4xl book:max-w-none mx-auto px-4 py-8 min-h-dvh">
            <BackButton className="mb-2" />
            <h1 className="text-3xl font-bold mb-6 gradient-text">{t('legal.page_title')}</h1>

            <Tabs value={activeTab} onValueChange={handleTabChange} className="w-full">
                <FoldableSplitPane bookOnly primary={
                <TabsList className="grid w-full grid-cols-1 md:grid-cols-3 book:grid-cols-1 h-auto glass-card border border-primary/15 p-1">
                    <TabsTrigger value="disclaimer" className={triggerClassName}>
                        <ShieldAlert className="w-4 h-4 mr-2" />
                        {t('legal.tabs.medical')}
                    </TabsTrigger>
                    <TabsTrigger value="privacy" className={triggerClassName}>
                        <Lock className="w-4 h-4 mr-2" />
                        {t('legal.tabs.privacy')}
                    </TabsTrigger>
                    <TabsTrigger value="terms" className={triggerClassName}>
                        <Scale className="w-4 h-4 mr-2" />
                        {t('legal.tabs.terms')}
                    </TabsTrigger>
                </TabsList>
                } secondary={
                <div className="mt-6 book:mt-0">
                    <TabsContent value="disclaimer">
                        <div className="relative overflow-hidden">
                            <div className="absolute inset-x-0 top-0 h-[1px] bg-gradient-to-r from-primary/50 via-secondary/40 to-transparent" />
                        <Card>
                            <CardHeader>
                                <CardTitle className="flex items-center text-destructive font-display">
                                    <Heart className="w-6 h-6 mr-2 text-primary" />
                                    {t('legal.medical.title')}
                                </CardTitle>
                            </CardHeader>
                            <CardContent className="space-y-4">
                                <Alert variant="destructive">
                                    <ShieldAlert className="h-4 w-4" />
                                    <AlertTitle>{t('legal.medical.warning_title')}</AlertTitle>
                                    <AlertDescription className="max-w-[50ch]">
                                        {t('legal.medical.warning_text')}
                                    </AlertDescription>
                                </Alert>

                                <div className="prose dark:prose-invert max-w-none">
                                    <p>
                                        {t('legal.medical.content_p1')}
                                    </p>
                                    <p>
                                        {t('legal.medical.content_p2')}
                                    </p>
                                    <p className="font-bold">
                                        {t('legal.medical.content_p3')}
                                    </p>
                                </div>
                            </CardContent>
                        </Card>
                        </div>
                    </TabsContent>

                    <TabsContent value="privacy">
                        <div className="relative overflow-hidden">
                            <div className="absolute inset-x-0 top-0 h-[1px] bg-gradient-to-r from-primary/50 via-secondary/40 to-transparent" />
                        <Card>
                            <CardHeader>
                                <CardTitle className="flex items-center text-primary font-display">
                                    <Lock className="w-6 h-6 mr-2 text-secondary" />
                                    {t('legal.privacy.title', 'Privacy Policy')}
                                </CardTitle>
                            </CardHeader>
                            <CardContent className="space-y-4">
                                <DraftNotice />
                                <PolicySections sections={PRIVACY_SECTIONS} />
                            </CardContent>
                        </Card>
                        </div>
                    </TabsContent>

                    <TabsContent value="terms">
                        <div className="relative overflow-hidden">
                            <div className="absolute inset-x-0 top-0 h-[1px] bg-gradient-to-r from-primary/50 via-secondary/40 to-transparent" />
                        <Card>
                            <CardHeader>
                                <CardTitle className="flex items-center font-display">
                                    <Shield className="w-6 h-6 mr-2 text-primary" />
                                    {t('legal.terms.title', 'Terms of Service')}
                                </CardTitle>
                            </CardHeader>
                            <CardContent className="space-y-4">
                                <DraftNotice />
                                <PolicySections sections={TERMS_SECTIONS} />
                            </CardContent>
                        </Card>
                        </div>
                    </TabsContent>
                </div>
                } />
            </Tabs>

            <p className="mt-6 text-center text-sm">
                <Link to="/legal/credits" className="underline underline-offset-2 text-muted-foreground hover:text-foreground">
                    {t('credits_page.title')}
                </Link>
            </p>

            {/* Liability note for generated plans; the site footer carries the copyright. */}
            <p className="mx-auto mt-12 max-w-md pb-8 text-center text-sm text-muted-foreground">
                {t('legal.footer.guidance')}
            </p>
        </div>
    );
}
