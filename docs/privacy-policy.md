# FitWizard privacy policy and terms of service

> **Draft for review (L9).** The English and Spanish texts are pending legal review. No effective date has been set. This checklist is internal.

- Last revised December 27, 2026
- The welcome reader and Legal page share the ordering in `src/components/legal/policyData.ts` and the text in `src/locales/en.json` and `src/locales/es.json`.
- Confirm the operator, jurisdiction, contact details, age policy and processing arrangements before release. Verify the deletion mailbox and response commitments before offering deletion by email.
- **Account-deletion page for Google Play:** `/legal?tab=privacy#delete-account` on the production web origin.
- **Source:** [`docs/store/DATA_INVENTORY.md`](store/DATA_INVENTORY.md), current through #100 (crash-report and analytics consent split, #98; PostHog, #75; deleted-item wipe, #96 and #97; local notifications, #89).
- **GDPR pre-review:** [`docs/store/GDPR_PRE_REVIEW.md`](store/GDPR_PRE_REVIEW.md). The clean copy for the reviewer is [`docs/store/PRIVACY_FOR_REVIEW.md`](store/PRIVACY_FOR_REVIEW.md).

## Where to fill in the operator facts

`src/lib/operator.ts` holds the legal name, address, support email, governing law, effective date and the reviewed flag. Both documents pick them up in English and Spanish, and the draft notice is removed only when every one is set. The other rows below are still edited in the locale files.

Decided 2026-12-22: the minimum age is **18**, and the health-data consent screen (DEBT-155) is built. The agreement is stored in the account's Supabase user metadata, so it needs no migration.

## Promises the text now makes (keep them true)

Set provider retention so data is not kept longer than needed; answer privacy requests within one month and appeals within 45 days; delete accounts requested by email within 30 days; answer questions about hosting region, retention periods and transfer safeguards; notify people of security incidents as law requires; have processor agreements in place.

## Values still to fill in

These internal review items are not approved policy language. Once verified, update both launch languages and refresh the review copies.

| Key | Current placeholder | Who |
|---|---|---|
| `controller` | [Lincoln confirms: name and postal address of the person or company responsible] | Lincoln (Art. 13(1)(a)) |
| `region` | [Lincoln confirms: Supabase project region] | Lincoln, from the Supabase dashboard |
| `email` | [Lincoln confirms: public support email] | Lincoln (not a personal address) |
| `jurisdiction` | [Lincoln confirms: governing law] | Lincoln, with the lawyer |
| `age` | 18 (decided; stated in the Terms, Policy and welcome screen) | Done |
| `backup` | [Lincoln confirms: Supabase backup period] | Lincoln, from the Supabase plan |
| `transfers` | [Lincoln confirms: each DPA accepted, and the transfer mechanism per provider] | Lincoln (pre-review, Art. 28 and Arts. 44–49) |
| `basis` | [lawyer confirms] | The reviewer (each legal basis is a proposal) |
| `syncConsent` | Built (`HealthConsentDialog`); the lawyer confirms the wording | The reviewer |
| `wipe` | [Lincoln confirms: live once migration 009 is applied to production] | Lincoln, at L2 step 5 |
| `sentryRegion`, `sentryRetention`, `sentryIp` | EU (Frankfurt) or US; 90 days; the IP setting | Lincoln at L6 |
| `posthogIp`, `posthogRetention` | "Discard client IP data"; the plan default | Lincoln at L6 |
| `vercelRegion`, `vercelRetention` | region from the dashboard; the plan default | Lincoln |
| `effective` | [Lincoln confirms: effective date, set at launch] | Lincoln |

---

# Privacy Policy

**Draft for review** · Last revised December 27, 2026

These documents are pending legal review and may change before publication. The effective date has not been set.

## Scope and key privacy choices

This Privacy Policy explains how FitWizard handles personal information on the web and in its mobile apps. You can plan and record workouts without an account. In guest mode, your training records remain on your device.

Signing in enables cloud synchronization. This can upload records you created as a guest, including nutrition entries, body measurements and recovery assessments.

Crash reporting, usage analytics and third-party food searches are optional and off by default. You control each separately. We do not sell personal information, display ads or track you across other apps or websites.

## Information we collect

The information FitWizard processes depends on your account status and the features you use.

- Training data: workout plans, workout logs (sets, reps, weight and effort), a workout in progress, personal records, your current week and your preferred weight unit.

- Nutrition data: the meals and foods you log, with calories and macros, and your nutrition profile (age, sex, height, weight, activity level, goal and water goal), targets, custom foods, favourite foods and saved meals.

- Body and recovery data: body measurements (such as body weight, body-fat percentage and tape measurements) and daily readiness check-ins (ratings for sleep quality, muscle soreness, energy and stress).

- Progress and library data: achievements, badges and streaks, custom exercises you create, favourite exercises, collections, filter presets, recently viewed exercises and library settings. When you are signed in, we also record which exercises you view.

- Setup answers: your answers in the plan wizard (goal, experience, equipment, muscles, schedule, and limits such as avoiding overhead work) and in onboarding (avatar, role and interests).

- Account data, if you sign in: your email address and a profile with a display name (taken from your email address) and your timezone. To sign in, we email you a link and a 6-digit code. The code is used once and is not stored by the app.

- Preferences include your privacy choices, language and theme. Synchronization metadata identifies changed records and the time of each change, separately from the records’ contents.

- Our hosting provider receives your IP address and details about your browser or device when it handles a request.

FitWizard does not access your location, contacts, camera, photos, or health records from other apps.

## Storage and synchronization

- On your device: in the app's own storage (IndexedDB in a browser, app storage files on iPhone and Android) and, for small settings, in browser storage. FitWizard adds no encryption of its own; your device's protections, such as a screen lock, apply.

- Your sign-in: when you sign in, a sign-in token from our authentication provider (Supabase) is saved on your device so you stay signed in after you close the app or browser. In a browser it's kept in this site's local storage; in the iPhone and Android apps it's kept in the app's private preferences. It identifies your session only and holds no workout or health data. Signing out deletes it from your device.

- When you sign in, Supabase stores your synchronized records in a cloud database. Access rules restrict each account to its own records. The hosting region is pending confirmation.

- What syncs: your plans, workout logs, personal records, nutrition logs and settings, body measurements, readiness check-ins, achievements, custom exercises and favourite exercises. The app syncs when you sign in, when your device comes back online, when you return to the app, and shortly after each change. Nothing is sent while you are offline or signed out; changes made while signed out are sent the next time you sign in.

- The first time you sign in on a device, the app keeps your account's copy of any record that exists in both places, and uploads only the records that exist only on that device.

- Signing out: the app syncs one last time, warns you if any changes haven't been backed up yet, and then erases your training data from the device. Your account keeps the synced copy.

- Supabase, Vercel, Sentry and PostHog are based in the United States. Your information may be processed outside your country of residence. The applicable transfer safeguards for data leaving the European Economic Area or the United Kingdom are under review.

## Service providers and disclosures

The following providers receive information in connection with the features described below.

- Supabase runs accounts, sign-in emails and the cloud database. It receives your email address, profile and synced data when you sign in. [Privacy policy](https://supabase.com/privacy)

- Vercel Inc. hosts our website and server functions. It receives your IP address and device details with each request. If you enable “Share anonymous usage statistics” on the web, Vercel Web Analytics also processes the page and referrer addresses, browser, operating system, device type and approximate country. It counts visits using a daily rotating identifier without setting cookies. This analytics feature does not run in the native iOS or Android apps. [Privacy policy](https://vercel.com/legal/privacy-policy)

- Open Food Facts provides food search, only if you turn on food lookup. It receives the barcode or search text and your IP address. Without food lookup, nothing is sent. [Privacy policy](https://world.openfoodfacts.org/privacy)

- Our servers download the exercise catalogue from wger. We search it on your device. Exercise images load directly from wger, which receives your IP address. Videos are optional. Loading a wger video shares the exercise and your IP address with wger. [Privacy policy](https://wger.de)

- You can read the steps without a demo. When you choose Load demo, our server can request a movement or search CrossFitOS by exercise name. Searches you submit also go to CrossFitOS. Your device loads media directly from CrossFitOS, which receives your IP address and the requested movement. We do not save a demo preference.
- 3D exercise guides are available only where they are switched on, and nothing loads until you open one. When you do, your device asks FitWizard's server for the 3D files. Our server, hosted by Vercel, gets them from Cloudflare, the company that stores them, and passes them to you. Vercel receives your IP address, as it does whenever you use our website or servers. Cloudflare sees only our server and which file was requested, not your IP address, your device details or anything about your account or workouts. The files may stay on your device so you can use the guide offline.

- When local matches are limited, our servers may send your search text to API Ninjas for extra suggestions. API Ninjas also supplies daily quotes. [Privacy policy](https://api-ninjas.com)

- If you enable “Send crash reports,” Sentry (Functional Software, Inc.) receives error messages, stack traces, the affected screen area, app version, browser, operating system and page path without query parameters. Reports exclude names, email addresses, account IDs, cookies and fitness or nutrition records. Sentry receives your IP address during transmission. [Privacy policy](https://sentry.io/privacy/)

- If you enable “Share anonymous usage statistics,” PostHog EU Cloud (Frankfurt, Germany) receives screen and feature events. These may include your goal type, training frequency, exercise count, session length and platform. Events exclude names, email addresses, account IDs, measurements, weights, repetitions, recovery answers and meal contents. We remove query strings, identifiers and invitation codes from page paths. PostHog receives your IP address during transmission. A random device identifier groups events until you disable analytics. Session recording, automatic click tracking and surveys are disabled. [Privacy policy](https://posthog.com/privacy)

Apple and Google distribute the app and collect their own data under their own policies. Workout reminders and rest-timer alerts in the iPhone and Android apps are local notifications: the app schedules them on your device, only after you allow notifications, and nothing about them leaves your device. Your reminder settings stay on the device and are not synced.

Social circles and the coach portal are switched off and collect nothing. We will update this policy before turning either on.

We do not sell or rent your data, and we do not share it for advertising.

## Purposes of processing

- We use the information you enter to generate plans, record workouts and meals, and display your progress. These functions run on your device in guest mode.

- When you sign in, we synchronize your records across devices. These records may include sensitive health information. The legal bases for processing, including the conditions for synchronizing health information, remain under review.

- We use your email address and session information to authenticate you and secure your account.

- We process exercise searches and requests for demonstrations. With your permission, we also send food searches to Open Food Facts.

- With your permission, we use diagnostic reports to identify and correct errors.

- With your permission, we analyze usage statistics to understand which features people use and improve the service.

- We limit requests to protect our servers against abuse and keep the service available.

## Data retention

- On your device: until you delete it in the app, use Erase data on this device, clear the app's or the browser's data, or uninstall the app.

- Your account retains synchronized records until you delete them or close the account. Your device keeps the latest 20 plans, but older plans may remain in your account. To propagate deletions across devices, the service uses a deletion marker containing a record ID or log date and the deletion time. The timing of permanent server removal is under review.

- Your email address, your profile and the record of which exercises you viewed are kept until you delete your account.

- Sign-in codes work once and expire after a short time.

- The sign-in token on your device: until you sign out, delete your account, or clear the app's or the browser's data.

- To prevent abuse, we limit how many requests each internet connection can make: 60 a minute, or 180 for 3D guide files. To count them, our server reads your IP address and immediately turns it into a scrambled code that doesn't show your address. We keep only that code and a count, in temporary memory that is erased when that server shuts down. Our own code never saves your IP address or writes it to a log. Vercel, which hosts our servers, may keep its own request logs under its own policy.

- Retention periods for Sentry reports, PostHog events and Vercel Web Analytics statistics are pending confirmation, as are Sentry and PostHog IP retention settings and the Sentry and Vercel processing regions. Open Food Facts, wger, CrossFitOS and API Ninjas apply their own retention policies.

## Your rights and controls

- Open Profile → Details → Privacy Settings to enable or disable crash reporting, usage statistics and food lookup independently. All three are off by default. Disabling an option stops future sharing for that feature immediately.

- Export: Profile → Details → Export Data (JSON) saves a file, in a common machine-readable format, with what the app keeps about you: plans (including a workout in progress), workout logs, personal records, nutrition logs and settings, body measurements, readiness check-ins, achievements, custom exercises, exercise favourites and collections, your wizard and onboarding answers, the date you agreed to these terms and your usage-statistics and food-lookup choices, and, if you are signed in, your account email and profile.

- You can delete plans, meals, custom foods, saved meals and body measurements in the app. When signed in, changes are synchronized with your account and other devices.

- No account: use FitWizard without signing in, and your training data stays on your device. To remove it, use Profile → Details → Erase data on this device.

- Depending on applicable law, you may request access, correction, deletion, portability or restriction of processing, object to processing, or lodge a complaint with your local data protection authority. Where processing relies on consent, you can withdraw it at any time without affecting prior lawful processing. Use the controls described here or contact the operator for assistance. We respond to privacy requests within one month.

## Delete your account

Account deletion is permanent. Before proceeding, save a copy of your records through Profile → Details → Export Data (JSON).

- Open Profile → Details → Delete account, enter DELETE and confirm. This removes your account, email, profile, plans, workout history, personal records, nutrition records and settings, measurements, recovery assessments, achievements, custom exercises, favorites, collections and exercise viewing history. The app also clears its data on the current device.

- Not signed in? Your data is only on your device. Remove it with Profile → Details → Erase data on this device (type DELETE to confirm), or by uninstalling the app or clearing the site's data in your browser.

- If you cannot sign in, you may request deletion by email from the address associated with your account using the subject “Delete my account.” We will verify your address and delete the account within 30 days. This option requires a support address, which has not yet been published.

- If you created a circle or challenge, it stays for its other members, with you removed as its creator.

- Other devices where you were signed in keep their copy on the device until you sign out there, or uninstall the app.

- Copies may remain in routine database backups until those backups expire. The backup retention period is pending confirmation. Providers may retain information already received under their own policies.

## Information security

We use HTTPS to encrypt data in transit. Cloud access rules restrict users to their own records. Account deletion credentials remain on the server. No system is completely secure. Protect your device and email account against unauthorized access.

## Children’s privacy

FitWizard is not directed to children. The minimum age for use is pending confirmation. If you believe a child has provided personal information, contact the operator to request review and deletion.

## Data controller and privacy requests

The operator responsible for processing personal information will publish its legal name, mailing address and privacy contact email before this policy takes effect.

## Changes to this policy

We will revise this policy as our data practices change and update the revision date. We will notify you in the app before material changes take effect.

---

# Terms of Service

**Draft for review** · Last revised December 27, 2026

These documents are pending legal review and may change before publication. The effective date has not been set.

## Acceptance and scope

These Terms of Service govern your use of the FitWizard website and mobile applications (“FitWizard”). By selecting “I Agree & Continue,” you accept these Terms and acknowledge the Privacy Policy. If you do not agree, do not use FitWizard. Optional data sharing is a separate choice.

## Fitness information and medical advice

FitWizard provides general fitness and nutrition information. Its plans, estimates and exercise demonstrations do not constitute medical advice, diagnosis or treatment. They cannot replace an assessment by a qualified healthcare professional. Review the Medical Disclaimer before starting a program.

## Your responsibilities

- Check with a healthcare professional before starting a new program, especially if you have a health condition or an injury.

- Train within your limits, use good form and suitable equipment, and stop if you feel pain, dizziness or shortness of breath.

- Provide accurate information about your goals, measurements and limitations. FitWizard uses your entries to generate plans and targets.

- Protect access to your device, email account and sign-in codes.

## Accounts and access

You may use FitWizard without an account. Signing in requires access to the email address associated with your account and enables synchronization across devices. The Privacy Policy explains how to export your records and delete your account.

## Acceptable use

When using FitWizard, you must not engage in any of the following activities.

- Use the service for unlawful purposes.

- Access another person’s account or data without authorization, or circumvent security controls or request limits.

- Interfere with the service, overload its systems or extract data through automated scraping.

- Copy, resell or redistribute FitWizard except as permitted by applicable licenses or law.

## License and third-party content

You may use FitWizard for personal, noncommercial purposes. Exercise and food information from wger and Open Food Facts remains subject to the respective providers’ licenses. We cannot guarantee the accuracy or completeness of third-party content.

CrossFitOS and wger provide optional exercise demonstrations. Sources and licenses for exercise text, photos, demonstrations and 3D guides are listed on the Exercise credits page. Demonstrations are shared under CC BY-SA 4.0.

3D exercise guides use a player, movements and body models © 2026 Mustafa Cihat Aykaş, and gym equipment models © 2026 devteamdrew (gym3d), each under the MIT License. The TalktoFit name and logo are not part of that license and are not used.

## Service availability and warranties

To the extent permitted by law, FitWizard is provided “as is” and “as available,” without express or implied warranties. We cannot guarantee uninterrupted access, error-free operation or preservation of every record. Export a copy of any records you need to retain.

## Limitation of liability

To the extent permitted by applicable law, we disclaim liability for injury, loss or damage arising from your use of FitWizard or its plans. Nothing in these Terms excludes or limits liability or consumer rights that cannot lawfully be excluded or limited.

## Changes, suspension and termination

We may revise these Terms and will update the revision date when we do. We will notify you of material changes in the app. You may stop using FitWizard at any time. We may suspend access for misuse of the service.

## Governing law

These Terms do not affect any mandatory protections you have under the laws that apply where you live. The governing jurisdiction is pending confirmation.

## Service provider and contact

The operator’s legal name, mailing address and contact email will be provided before these Terms take effect.

---

## Notes for the reviewer

These are the facts in the code that the text above relies on, so the reviewer can check them.

| Claim | Where it comes from |
|---|---|
| Guests send no training data to us | Sync runs only for a signed-in user with Supabase configured (`src/lib/sync/triggers.ts`); `DATA_INVENTORY.md` "Signed in" |
| What syncs, and when | Contract 5 in [`docs/project/CONTRACTS.md`](project/CONTRACTS.md); plans through the same engine (`plansCollection` in `src/lib/sync/collections/training.ts`, #81), favourites through `user_exercise_preferences` |
| Deleting a synced item wipes its content on the server; only the key, `user_id`, `deleted_at` and `updated_at` remain, and other devices remove the item | Migration `supabase/migrations/009_purge_tombstone_content.sql` (#97; trigger on `plans` and the seven 007 tables; `plans.created_at` also kept) and `keyOfTombstone()` in `src/lib/sync/engine.ts` (#96). The client change must ship before 009 reaches production (`docs/SUPABASE_MIGRATIONS.md`, L2 step 5); until then the `wipe` placeholder stays. Plans use the engine since #81; the 20-plan device cap never deletes from the account (`trackDeletions: false`) |
| Sign-out syncs, warns about unsent changes, then erases the device | `prepareSignOut()` and `completeSignOut()` in `src/lib/sync/signOut.ts` (#81) |
| Account deletion removes every linked row | `supabase/functions/delete-account/` and the cascade checked by `supabase/tests/delete_account.test.sql` (contract 4) |
| In-app Delete account and Erase data on this device | Profile → Details (`src/components/account/AccountDeletionSection.tsx`, Lane F Day 4, #73); wording from the Lane F Day 4 handoff. Not yet run against the deployed function (Gate 1, after L10) |
| Email deletion within 30 days | Default chosen here; Lincoln to confirm the process and time |
| 3D guide files come through our proxy, without the user's IP address, cookies or browser details | `src/lib/services/api/exercise3dEndpoints.ts` (only the validated file path goes upstream; `api/_tests/exercise-3d.test.ts`); the CSP in `vercel.json` does not allow the file host |
| Only a one-way token of the IP is kept for the rate limit | `tokenizeClientIp()` in `api/_lib/guard.ts`; see "Our own API functions" in `DATA_INVENTORY.md` |
| Crash reports and usage statistics are separate opt-ins, both off by default, revoked without a reload | `src/components/legal/ConsentModal.tsx`, `src/lib/consent.ts` (`fitwizard_crash_reports_consent`, `fitwizard_analytics_consent`), `Sentry.close()` in `src/lib/monitoring.ts`, `opt_out_capturing()` in `src/lib/analytics/track.ts`, Vercel Analytics unmount in `src/App.tsx` (#98). Nothing is sent until L6 sets the DSN and key |
| PostHog EU, no person profiles, allow-listed properties, URLs reduced to route patterns | `buildPostHogConfig` and `scrubUrl` in `src/lib/analytics/track.ts` (#75): `api_host` `eu.i.posthog.com`, `person_profiles: 'never'`, `opt_out_persistence_by_default: true` |
| Vercel Web Analytics: no cookies, daily-resetting hash, web only | Vercel's Web Analytics privacy page (checked by search 2026-11-28; it does not say outright that the raw IP is dropped, hence "not linked to your IP"); `!nativeApp` in `src/App.tsx` (DEBT-127, #75). Full URLs are still sent until DEBT-149 is fixed (Lane C Day 6) |
| Local notifications stay on the device | `src/hooks/useLocalNotifications.ts` (contract 10, #89); `fitwizard-reminders` and `fitwizard-notif-asked` are device-only and not synced |
| Export contents | `buildUserDataExport` in `src/lib/dataExport.ts`, export version 3 (#73). The `consent` block has the consent date, analytics and food lookup, **not** the crash-report flag yet (Lane C Day 5 asked Lane F to add it; DEBT-150), so the text names only those |
| No camera, location or contacts access | No camera, location or contacts API is used in `src/`, and the native projects declare no such permissions |
| Other devices keep their copy after deletion | Lane F Day 4 handoff (new issue); Lane E Day 7 sign-out work |
| Sign-in token kept on the device until sign-out | `src/lib/authSessionStorage.ts` (Lane H Day 4, #74; ADR 12): localStorage on the web, `@capacitor/preferences` in the apps |

The third-party privacy links were written from known URLs and are not verified yet. Vendor transfer facts (DPAs, SCCs, DPF, regions) are checked in the GDPR pre-review, with sources.
