/**
 * Facts about whoever runs FitWizard, shown in the Privacy Policy and Terms.
 * Fill these in; the policy text in every language picks them up. The "Draft for
 * review" notice stays until every field is set and `legallyReviewed` is true.
 * Confirm the Supabase region and the other items in docs/privacy-policy.md first.
 */
export const OPERATOR = {
  /** Legal name of the person or company responsible. */
  legalName: '',
  /** Postal address. */
  address: '',
  /** Public support and privacy email, not a personal one. */
  email: '',
  /** For example "the State of California, United States". */
  governingLaw: '',
  /** The day the documents take effect, as YYYY-MM-DD. */
  effectiveDate: '',
  /** Set to true only after a professional has reviewed both documents. */
  legallyReviewed: false,
};

export type Operator = typeof OPERATOR;

export function isPolicyPublished(operator: Operator = OPERATOR): boolean {
  return operator.legallyReviewed && Object.values(operator).every((value) => value !== '');
}
