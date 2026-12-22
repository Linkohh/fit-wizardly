import { FilePenLine } from "lucide-react";
import { useTranslation } from "react-i18next";
import { OPERATOR, isPolicyPublished } from "@/lib/operator";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { usePolicyText, type PolicySection } from "./policyData";

export function PolicySections({ sections, prefix = "" }: { sections: readonly PolicySection[], prefix?: string }) {
    const { t } = useTranslation();
    const text = usePolicyText();

    return (
        <div className="prose dark:prose-invert max-w-none">
            {sections.map((section) => (
                <section key={section.id} id={prefix + section.id} aria-labelledby={`${prefix}${section.id}-title`} className="scroll-mt-24">
                    <h3 tabIndex={prefix ? -1 : undefined} id={`${prefix}${section.id}-title`}>{text(section.title)}</h3>
                    {section.paragraphs?.map((line) => <p key={line[0]}>{text(line)}</p>)}
                    {section.items && (
                        <ul>
                            {section.items.map((item) => (
                                <li key={item[0]}>
                                    {text(item)}
                                    {item[1] && (
                                        <>
                                            {' '}
                                            <a href={item[1]} target="_blank" rel="noopener noreferrer" className="underline text-primary">
                                                {t('legal.privacy.policy_link', 'Privacy policy')}
                                            </a>
                                        </>
                                    )}
                                </li>
                            ))}
                        </ul>
                    )}
                    {section.closing?.map((line) => <p key={line[0]}>{text(line)}</p>)}
                </section>
            ))}
        </div>
    );
}

export function DraftNotice() {
    const text = usePolicyText();
    const { t } = useTranslation();
    if (isPolicyPublished()) {
        return <p className="text-sm text-muted-foreground">{t('legal.effective', { date: OPERATOR.effectiveDate })}</p>;
    }
    return (
        <Alert role="note">
            <FilePenLine className="h-4 w-4" />
            <AlertTitle>{text(['legal.draft.title'])}</AlertTitle>
            <AlertDescription>
                <p>{text(['legal.draft.text'])}</p>
                <p className="mt-1 text-muted-foreground">
                    {text(['legal.draft.dates'])}
                </p>
            </AlertDescription>
        </Alert>
    );
}
