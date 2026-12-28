import { useTranslation } from "react-i18next";
import { OPERATOR } from "@/lib/operator";

/** Stable anchor Google Play links to: /legal?tab=privacy#delete-account */
export const DELETE_ACCOUNT_SECTION_ID = 'delete-account';

type Line = readonly [key: string];
type Item = readonly [key: string, href?: string];

export interface PolicySection {
    id: string;
    title: Line;
    paragraphs?: readonly Line[];
    items?: readonly Item[];
    closing?: readonly Line[];
}

export const PRIVACY_SECTIONS: readonly PolicySection[] = [
    {
        id: 'summary',
        title: ['legal.privacy.summary.title'],
        paragraphs: [
            ['legal.privacy.summary.p1'],
            ['legal.privacy.summary.p2'],
            ['legal.privacy.summary.p3'],
        ],
    },
    {
        id: 'what-we-collect',
        title: ['legal.privacy.collect.title'],
        paragraphs: [['legal.privacy.collect.intro']],
        items: [
            ['legal.privacy.collect.training'],
            ['legal.privacy.collect.nutrition'],
            ['legal.privacy.collect.body'],
            ['legal.privacy.collect.progress'],
            ['legal.privacy.collect.setup'],
            ['legal.privacy.collect.account'],
            ['legal.privacy.collect.settings'],
            ['legal.privacy.collect.technical'],
            ['legal.privacy.collect.notes'],
            ['legal.privacy.collect.motion'],
        ],
        closing: [['legal.privacy.collect.not_collected']],
    },
    {
        id: 'where-it-is-stored',
        title: ['legal.privacy.storage.title'],
        items: [
            ['legal.privacy.storage.device'],
            ['legal.privacy.storage.session'],
            ['legal.privacy.storage.cloud'],
            ['legal.privacy.storage.sync'],
            ['legal.privacy.storage.first_sign_in'],
            ['legal.privacy.storage.sign_out'],
            ['legal.privacy.storage.transfers'],
        ],
    },
    {
        id: 'who-receives-it',
        title: ['legal.privacy.recipients.title'],
        paragraphs: [['legal.privacy.recipients.intro']],
        items: [
            ['legal.privacy.recipients.supabase', 'https://supabase.com/privacy'],
            ['legal.privacy.recipients.vercel', 'https://vercel.com/legal/privacy-policy'],
            ['legal.privacy.recipients.open_food_facts', 'https://world.openfoodfacts.org/privacy'],
            ['legal.privacy.recipients.wger', 'https://wger.de'],
            ['legal.privacy.recipients.crossfitos'],
            ['legal.privacy.recipients.exercise3d_cdn', 'https://www.cloudflare.com/privacypolicy/'],
            ['legal.privacy.recipients.api_ninjas', 'https://api-ninjas.com'],
            ['legal.privacy.recipients.sentry', 'https://sentry.io/privacy/'],
            ['legal.privacy.recipients.posthog', 'https://posthog.com/privacy'],
            ['legal.privacy.recipients.github', 'https://docs.github.com/site-policy/privacy-policies/github-privacy-statement'],
        ],
        closing: [
            ['legal.privacy.recipients.app_stores'],
            ['legal.privacy.recipients.off_features'],
            ['legal.privacy.recipients.no_sale'],
        ],
    },
    {
        id: 'disclosures',
        title: ['legal.privacy.disclosures.title'],
        items: [
            ['legal.privacy.disclosures.law'],
            ['legal.privacy.disclosures.transfer'],
            ['legal.privacy.disclosures.breach'],
        ],
    },
    {
        id: 'why-we-use-it',
        title: ['legal.privacy.purposes.title'],
        items: [
            ['legal.privacy.purposes.features'],
            ['legal.privacy.purposes.sync'],
            ['legal.privacy.purposes.sign_in'],
            ['legal.privacy.purposes.lookups'],
            ['legal.privacy.purposes.crashes'],
            ['legal.privacy.purposes.analytics'],
            ['legal.privacy.purposes.abuse'],
        ],
    },
    {
        id: 'how-long-we-keep-it',
        title: ['legal.privacy.retention.title'],
        items: [
            ['legal.privacy.retention.device'],
            ['legal.privacy.retention.cloud'],
            ['legal.privacy.retention.account'],
            ['legal.privacy.retention.code'],
            ['legal.privacy.retention.session'],
            ['legal.privacy.retention.ip'],
            ['legal.privacy.retention.third_parties'],
        ],
    },
    {
        id: 'your-choices',
        title: ['legal.privacy.choices.title'],
        items: [
            ['legal.privacy.choices.consent'],
            ['legal.privacy.choices.export'],
            ['legal.privacy.choices.delete_items'],
            ['legal.privacy.choices.guest'],
            ['legal.privacy.choices.rights'],
        ],
    },
    {
        id: DELETE_ACCOUNT_SECTION_ID,
        title: ['legal.privacy.delete_account.title'],
        paragraphs: [['legal.privacy.delete_account.intro']],
        items: [
            ['legal.privacy.delete_account.in_app'],
            ['legal.privacy.delete_account.guest'],
            ['legal.privacy.delete_account.by_email'],
            ['legal.privacy.delete_account.circles'],
            ['legal.privacy.delete_account.other_devices'],
            ['legal.privacy.delete_account.what_may_remain'],
        ],
    },
    {
        id: 'consumer-health-data',
        title: ['legal.privacy.health.title'],
        paragraphs: [['legal.privacy.health.intro']],
        items: [
            ['legal.privacy.health.what'],
            ['legal.privacy.health.use'],
            ['legal.privacy.health.share'],
            ['legal.privacy.health.rights'],
        ],
    },
    {
        id: 'us-state-rights',
        title: ['legal.privacy.states.title'],
        paragraphs: [['legal.privacy.states.p1'], ['legal.privacy.states.p2']],
    },
    {
        id: 'security',
        title: ['legal.privacy.security.title'],
        paragraphs: [['legal.privacy.security.p1']],
    },
    {
        id: 'children',
        title: ['legal.privacy.children.title'],
        paragraphs: [['legal.privacy.children.p1']],
    },
    {
        id: 'contact',
        title: ['legal.privacy.contact.title'],
        paragraphs: [['legal.privacy.contact.p1']],
    },
    {
        id: 'changes',
        title: ['legal.privacy.changes.title'],
        paragraphs: [['legal.privacy.changes.p1']],
    },
];

export const TERMS_SECTIONS: readonly PolicySection[] = [
    {
        id: 'terms-acceptance',
        title: ['legal.terms.acceptance.title'],
        paragraphs: [['legal.terms.acceptance.p1']],
    },
    {
        id: 'terms-not-medical-advice',
        title: ['legal.terms.not_medical.title'],
        paragraphs: [['legal.terms.not_medical.p1']],
    },
    {
        id: 'terms-your-responsibility',
        title: ['legal.terms.responsibility.title'],
        items: [
            ['legal.terms.responsibility.check'],
            ['legal.terms.responsibility.limits'],
            ['legal.terms.responsibility.accuracy'],
            ['legal.terms.responsibility.security'],
        ],
    },
    {
        id: 'terms-assumption-of-risk',
        title: ['legal.terms.risk.title'],
        paragraphs: [['legal.terms.risk.p1']],
    },
    {
        id: 'terms-estimates',
        title: ['legal.terms.estimates.title'],
        paragraphs: [['legal.terms.estimates.p1']],
    },
    {
        id: 'terms-accounts',
        title: ['legal.terms.accounts.title'],
        paragraphs: [['legal.terms.accounts.p1']],
    },
    {
        id: 'terms-acceptable-use',
        title: ['legal.terms.acceptable_use.title'],
        paragraphs: [['legal.terms.acceptable_use.intro']],
        items: [
            ['legal.terms.acceptable_use.unlawful'],
            ['legal.terms.acceptable_use.access'],
            ['legal.terms.acceptable_use.overload'],
            ['legal.terms.acceptable_use.redistribute'],
        ],
    },
    {
        id: 'terms-licence',
        title: ['legal.terms.licence.title'],
        paragraphs: [
            ['legal.terms.licence.p1'],
            ['legal.terms.licence.demos'],
            ['legal.terms.licence.exercise3d'],
        ],
    },
    {
        id: 'terms-ownership',
        title: ['legal.terms.content.title'],
        paragraphs: [['legal.terms.content.p1'], ['legal.terms.content.p2']],
    },
    {
        id: 'terms-third-party',
        title: ['legal.terms.third_party.title'],
        paragraphs: [['legal.terms.third_party.p1']],
    },
    {
        id: 'terms-no-warranty',
        title: ['legal.terms.warranty.title'],
        paragraphs: [['legal.terms.warranty.p1']],
    },
    {
        id: 'terms-liability',
        title: ['legal.terms.liability.title'],
        paragraphs: [['legal.terms.liability.p1'], ['legal.terms.liability.cap']],
    },
    {
        id: 'terms-indemnity',
        title: ['legal.terms.indemnity.title'],
        paragraphs: [['legal.terms.indemnity.p1']],
    },
    {
        id: 'terms-changes',
        title: ['legal.terms.changes.title'],
        paragraphs: [['legal.terms.changes.p1']],
    },
    {
        id: 'terms-governing-law',
        title: ['legal.terms.law.title'],
        paragraphs: [['legal.terms.law.p1']],
    },
    {
        id: 'terms-disputes',
        title: ['legal.terms.disputes.title'],
        paragraphs: [['legal.terms.disputes.p1']],
    },
    {
        id: 'terms-app-stores',
        title: ['legal.terms.stores.title'],
        paragraphs: [['legal.terms.stores.p1'], ['legal.terms.stores.p2']],
    },
    {
        id: 'terms-general',
        title: ['legal.terms.general.title'],
        paragraphs: [['legal.terms.general.p1']],
    },
    {
        id: 'terms-contact',
        title: ['legal.terms.contact.title'],
        paragraphs: [['legal.terms.contact.p1']],
    },
];

/** Lines with a `_filled` wording, used once the operator facts they name are set. */
const NEEDS: Record<string, readonly (keyof typeof OPERATOR)[]> = {
    'legal.privacy.contact.p1': ['legalName', 'address', 'email'],
    'legal.privacy.delete_account.by_email': ['email'],
    'legal.terms.contact.p1': ['legalName', 'address', 'email'],
    'legal.terms.law.p1': ['governingLaw'],
};

export function usePolicyText() {
    const { t } = useTranslation();
    return ([key]: Line | Item) =>
        NEEDS[key]?.every((field) => OPERATOR[field]) ? t(`${key}_filled`, { ...OPERATOR }) : t(key);
}
