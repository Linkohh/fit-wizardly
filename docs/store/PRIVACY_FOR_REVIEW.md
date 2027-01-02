# FitWizard privacy policy and terms: clean copy for review (L9)

> **Pending professional review.** The English copy below matches the December 22, 2026 reader. The Spanish version in `src/locales/es.json` also needs review. See the [release checklist](../privacy-policy.md) for unresolved facts. The earlier pre-review below records open questions and needs revalidation before launch.

## Pre-review summary

The full pre-review, with evidence for every row, is [`GDPR_PRE_REVIEW.md`](GDPR_PRE_REVIEW.md).

**What the app does.** FitWizard is a free workout planner and log. It works fully without an account; a guest's data stays on the device. Signing in (email code) syncs plans, workout logs, personal records, nutrition, body measurements and readiness check-ins to Supabase. Three optional tools are off by default and can each be turned off at once: crash reports (Sentry), usage statistics (PostHog EU and Vercel Web Analytics), and food lookup (Open Food Facts). There are no ads, no sale of data and no tracking across apps.

**Covered:** separate, unticked opt-ins with immediate withdrawal (Art. 7); privacy by default and minimised analytics (Art. 25); self-service export, item deletion with a server-side wipe, account deletion and guest erase (Arts. 15–20); policy content for most Art. 13 items; device storage needs no consent beyond what's gated (ePrivacy).

**Open items (2026-12-22):**
1. The operator address reads "Remote", which is not a postal address.
2. EU/UK: no representative is appointed and the app is not geo-restricted.
3. Processor agreements (Supabase, Vercel, Sentry, PostHog), hosting regions, retention settings and the transfer mechanism are unconfirmed. The policy now states criteria and offers details on request.
4. Migration 009 (wiping the content of deleted rows) may not be on production yet.
5. Virginia generally does not enforce advance waivers of liability for personal injury caused by negligence; please advise on the assumption-of-risk and liability sections.
6. No arbitration or class-action waiver is included. Please advise.
7. Washington and Nevada consumer health data: confirm whether a separate, separately linked policy and separate consent for any sharing are required.

**For the reviewer.** Eleven questions are listed in the pre-review §C, including whether workout logs are health data, whether "anonymous usage statistics" should say "pseudonymous", which authority gets a breach notice, and whether Washington's My Health My Data Act applies.

---

# Privacy Policy

**Draft for review** · Last revised December 22, 2026

These documents are pending legal review and may change before publication. The effective date has not been set.

## Scope and key privacy choices

This Privacy Policy explains how FitWizard handles personal information on the web and in its mobile apps. You can plan and record workouts without an account. In guest mode, your training records remain on your device.

Signing in enables cloud synchronization. Health and fitness records, including ones you created as a guest, such as nutrition entries, body measurements and recovery assessments, are uploaded only after you also agree on a separate screen.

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

- Notes and other text: anything you type into notes, names of custom exercises or foods, or search boxes. Please do not enter information you do not want stored.

- Device motion: on phones, the welcome screen can use the motion sensor for a tilt effect, after any permission your device requires. Motion readings are not stored or sent anywhere.

FitWizard does not access your location, contacts, camera, photos, or health records from other apps.

## Storage and synchronization

- On your device: in the app's own storage (IndexedDB in a browser, app storage files on iPhone and Android) and, for small settings, in browser storage. FitWizard adds no encryption of its own; your device's protections, such as a screen lock, apply.

- Your sign-in: when you sign in, a sign-in token from our authentication provider (Supabase) is saved on your device so you stay signed in after you close the app or browser. In a browser it's kept in this site's local storage; in the iPhone and Android apps it's kept in the app's private preferences. It identifies your session only and holds no workout or health data. Signing out deletes it from your device.

- When you sign in, Supabase stores your synchronized records in a cloud database. Access rules restrict each account to its own records. Health and fitness records reach that database only after you agree on the separate consent screen. You may ask us which region hosts the database.

- The timing below applies to health and fitness records once you have agreed to back them up. What syncs: your plans, workout logs, personal records, nutrition logs and settings, body measurements, readiness check-ins, achievements, custom exercises and favourite exercises. The app syncs when you sign in, when your device comes back online, when you return to the app, and shortly after each change. Nothing is sent while you are offline or signed out; changes made while signed out are sent the next time you sign in.

- The first time you sign in on a device, the app keeps your account's copy of any record that exists in both places, and uploads only the records that exist only on that device.

- Signing out: the app syncs one last time, warns you if any changes haven't been backed up yet, and then erases your training data from the device. Your account keeps the synced copy.

- Our service providers include companies based in the United States, and FitWizard is operated from the United States. If you use it from another country, your information is processed in the United States and possibly other countries, whose data protection laws may differ from yours. You may ask us what safeguards apply to a particular provider.

## Service providers and disclosures

The following providers receive information in connection with the features described below.

- Supabase runs accounts, sign-in emails and the cloud database. It receives your email address, profile and synced data when you sign in.

- Vercel Inc. hosts our website and server functions. It receives your IP address and device details with each request. If you enable “Share anonymous usage statistics” on the web, Vercel Web Analytics also processes the page and referrer addresses, browser, operating system, device type and approximate country. It counts visits using a daily rotating identifier without setting cookies. This analytics feature does not run in the native iOS or Android apps.

- Open Food Facts provides food search, only if you turn on food lookup. It receives the barcode or search text and your IP address. Without food lookup, nothing is sent.

- Our servers download the exercise catalogue from wger. We search it on your device. Exercise images load directly from wger, which receives your IP address. Videos are optional. Loading a wger video shares the exercise and your IP address with wger.

- You can read the steps without a demo. When you choose Load demo, our server can request a movement or search CrossFitOS by exercise name. Searches you submit also go to CrossFitOS. Your device loads media directly from CrossFitOS, which receives your IP address and the requested movement. We do not save a demo preference.

- 3D exercise guides are available only where they are switched on, and nothing loads until you open one. When you do, your device asks FitWizard's server for the 3D files. Our server, hosted by Vercel, gets them from Cloudflare, the company that stores them, and passes them to you. Vercel receives your IP address, as it does whenever you use our website or servers. Cloudflare sees only our server and which file was requested, not your IP address, your device details or anything about your account or workouts. The files may stay on your device so you can use the guide offline.

- When local matches are limited, our servers may send your search text to API Ninjas for extra suggestions. API Ninjas also supplies daily quotes.

- If you enable “Send crash reports,” Sentry (Functional Software, Inc.) receives error messages, stack traces, the affected screen area, app version, browser, operating system and page path without query parameters. Reports exclude names, email addresses, account IDs, cookies and fitness or nutrition records. Sentry receives your IP address during transmission.

- If you enable “Share anonymous usage statistics,” PostHog EU Cloud (Frankfurt, Germany) receives screen and feature events. These may include your goal type, training frequency, exercise count, session length and platform. Events exclude names, email addresses, account IDs, measurements, weights, repetitions, recovery answers and meal contents. We remove query strings, identifiers and invitation codes from page paths. PostHog receives your IP address during transmission. A random device identifier groups events until you disable analytics. Session recording, automatic click tracking and surveys are disabled.

- Android test builds downloaded from GitHub ask GitHub whether a newer version exists and download updates from it. GitHub receives your IP address and request details.

Apple and Google distribute the app and collect their own data under their own policies. Workout reminders and rest-timer alerts in the iPhone and Android apps are local notifications: the app schedules them on your device, only after you allow notifications, and nothing about them leaves your device. Your reminder settings stay on the device and are not synced.

Social circles and the coach portal are switched off and collect nothing. We will update this policy before turning either on.

We do not sell or rent your data, and we do not share it for advertising.

## Legal and other disclosures

- We may disclose information if the law, a court order or another valid legal process requires it, or if we believe in good faith that it is necessary to protect the safety of a person, to investigate fraud or abuse, or to establish or defend legal claims.

- If FitWizard is reorganized, transferred or sold, information may pass to the new operator, who must honor this policy for it. We will notify you in the app, and we will obtain any consent the law requires before health data is transferred.

- If a security incident affects your information, we will notify you and the authorities as applicable law requires.

## Purposes of processing

- We use the information you enter to generate plans, record workouts and meals, and display your progress. These functions run on your device in guest mode.

- Synchronization keeps your records across devices. When you sign in, your account details, favourite exercises, library settings and viewed exercises are stored in your account. Health and fitness records are synchronized only after you give explicit consent on a separate screen.

- We use your email address and session information to authenticate you and secure your account.

- We process exercise searches and requests for demonstrations. With your permission, we also send food searches to Open Food Facts.

- With your permission, we use diagnostic reports to identify and correct errors.

- With your permission, we analyze usage statistics to understand which features people use and improve the service.

- We limit requests to protect our servers against abuse and keep the service available.

## Data retention

- On your device: until you delete it in the app, use Erase data on this device, clear the app's or the browser's data, or uninstall the app.

- Your account retains synchronized records until you delete them or close the account. Your device keeps the latest 20 plans, but older plans may remain in your account. So that deletions reach your other devices, the service keeps a deletion marker containing a record ID or log date and the deletion time, which may remain until you delete your account.

- Your email address, your profile and the record of which exercises you viewed are kept until you delete your account.

- Sign-in codes work once and expire after a short time.

- The sign-in token on your device: until you sign out, delete your account, or clear the app's or the browser's data.

- To prevent abuse, we limit how many requests each internet connection can make: 60 a minute, or 180 for 3D guide files. To count them, our server reads your IP address and immediately turns it into a scrambled code that doesn't show your address. We keep only that code and a count, in temporary memory that is erased when that server shuts down. Our own code never saves your IP address or writes it to a log. Vercel, which hosts our servers, may keep its own request logs under its own policy.

- Crash reports, usage events and web analytics statistics are kept by Sentry, PostHog and Vercel for the periods set by our plan and settings with each provider, and no longer than needed to fix errors and understand usage. You may ask us for the current periods. Open Food Facts, wger, CrossFitOS, API Ninjas and GitHub apply their own retention policies.

## Your rights and controls

- Open Profile → Details → Privacy Settings to enable or disable crash reporting, usage statistics and food lookup independently. All three are off by default. Disabling an option stops future sharing for that feature immediately. While signed in, you can withdraw your consent to cloud storage with Profile → Details → Stop cloud backup; this stops synchronization and signs you out. Delete your account to remove the copy already stored.

- Export: Profile → Details → Export Data (JSON) saves a file, in a common machine-readable format, with what the app keeps about you: plans (including a workout in progress), workout logs, personal records, nutrition logs and settings, body measurements, readiness check-ins, achievements, custom exercises, exercise favourites and collections, your wizard and onboarding answers, the date you agreed to these terms and your crash-report, usage-statistics and food-lookup choices, and, if you are signed in, your account email and profile.

- You can delete plans, meals, custom foods, saved meals and body measurements in the app. When signed in, changes are synchronized with your account and other devices.

- No account: use FitWizard without signing in, and your training data stays on your device. To remove it, use Profile → Details → Erase data on this device.

- Depending on applicable law, you may request access, correction, deletion, portability or restriction of processing, object to processing, or lodge a complaint with your local data protection authority. Where processing relies on consent, you can withdraw it at any time without affecting prior lawful processing. Use the controls described here or contact the operator for assistance. We respond to privacy requests within one month.

## Delete your account

Account deletion is permanent. Before proceeding, save a copy of your records through Profile → Details → Export Data (JSON).

- Open Profile → Details → Delete account, enter DELETE and confirm. This removes your account, email, profile, plans, workout history, personal records, nutrition records and settings, measurements, recovery assessments, achievements, custom exercises, favorites, collections and exercise viewing history. The app also clears its data on the current device.

- Not signed in? Your data is only on your device. Remove it with Profile → Details → Erase data on this device (type DELETE to confirm), or by uninstalling the app or clearing the site's data in your browser.

- If you cannot sign in, you may request deletion by emailing patch.linc@dotmail.com from the address associated with your account, with the subject “Delete my account.” We will verify your address and delete the account within 30 days.

- If you created a circle or challenge, it stays for its other members, with you removed as its creator.

- Other devices where you were signed in keep their copy on the device until you sign out there, or uninstall the app.

- Copies may remain in routine database backups until our database provider overwrites or deletes them on its normal schedule. Providers may retain information already received under their own policies, and we may keep what the law requires us to keep.

## Consumer health data

This section applies to information about your physical or mental health, including under laws such as Washington’s My Health My Data Act and Nevada’s consumer health data law.

- Categories and sources: body measurements, readiness check-ins, nutrition records, training records and physical limitations, all entered by you or calculated from what you enter.

- Purposes: to provide the features you ask for and, with your consent, to back up and synchronize your records. We do not use this data for advertising.

- Sharing: Supabase processes synchronized records for us. If you turn on usage statistics, PostHog receives limited training details such as goal type and exercise count. We never sell consumer health data.

- Your rights: you may ask to confirm, access and delete consumer health data, to get a list of those who received it, and to withdraw consent, using the in-app controls or the contact email in this policy.

## United States privacy rights

Depending on the state you live in, you may have the right to know, access, correct, delete and receive a copy of your personal information, and to opt out of its sale, targeted advertising or certain profiling. We do not sell personal information, use it for targeted advertising or profile you in ways that produce legal or similarly significant effects. We will not discriminate against you for using your rights.

To make a request, email the contact address in this policy. We may need to verify your identity. If we decline a request, you may appeal by replying with the subject “Privacy appeal.” We will answer appeals within 45 days, and you may also contact your state attorney general.

## Information security

We use HTTPS to encrypt data in transit. Cloud access rules restrict users to their own records. Account deletion credentials remain on the server. No system is completely secure. Protect your device and email account against unauthorized access.

## Children’s privacy

FitWizard is for people aged 18 or older and is not directed to children. If you believe someone under 18 has provided personal information, contact the operator to request review and deletion.

## Data controller and privacy requests

Lincoln Ogden, Remote, is responsible for processing your personal information. Send privacy requests to patch.linc@dotmail.com.

## Changes to this policy

We will revise this policy as our data practices change and update the revision date. Before a material change takes effect, the app will ask you to review and accept the updated documents. Where the law requires your consent for a change, we will ask for it.

---

# Terms of Service

**Draft for review** · Last revised December 22, 2026

These documents are pending legal review and may change before publication. The effective date has not been set.

## Acceptance and scope

These Terms of Service govern your use of the FitWizard website and mobile applications (“FitWizard”). By selecting “I Agree & Continue,” you accept these Terms and acknowledge the Privacy Policy. If you do not agree, do not use FitWizard. Optional data sharing is a separate choice. You must be 18 or older to use FitWizard.

## Fitness information and medical advice

FitWizard provides general fitness and nutrition information. Its plans, estimates and exercise demonstrations do not constitute medical advice, diagnosis or treatment. They cannot replace an assessment by a qualified healthcare professional. Review the Medical Disclaimer before starting a program.

## Your responsibilities

- Check with a healthcare professional before starting a new program, especially if you have a health condition or an injury.

- Train within your limits, use good form and suitable equipment, and stop if you feel pain, dizziness or shortness of breath.

- Provide accurate information about your goals, measurements and limitations. FitWizard uses your entries to generate plans and targets.

- Protect access to your device, email account and sign-in codes.

## Assumption of risk

EXERCISE CARRIES RISKS, INCLUDING MUSCLE AND JOINT INJURY, HEART PROBLEMS, FAINTING, PERMANENT DISABILITY AND DEATH. BY USING FITWIZARD YOU CHOOSE TO TAKE PART VOLUNTARILY AND, TO THE EXTENT THE LAW ALLOWS, YOU ACCEPT THOSE RISKS. FitWizard does not supervise your training, check your form or inspect your equipment. Stop and seek medical help if you feel unwell. In an emergency, call your local emergency number.

## Estimates and no guaranteed results

Calories, macros, targets, suggested weights, records and recovery scores are estimates that can be wrong. Injury and equipment filters may miss things. Check that every exercise and food is appropriate for you, including for allergies and medical diets. We do not promise any fitness, health or body result.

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

CrossFitOS and wger provide optional exercise demonstrations. Each demonstration identifies its source and the applicable CC BY-SA 4.0 license.

## Ownership and your content

The FitWizard name, design, software and original content belong to the operator or its licensors. Open-source and third-party material remains under its own license. These Terms give you a limited, revocable, non-exclusive, non-transferable right to use the service.

You keep your rights in what you enter. You allow us to store and process it only to provide and secure the service. If you send us feedback, we may use it without obligation to you. If you believe content in FitWizard infringes your rights, email the contact address with enough detail to find and assess it.

## Third-party services

FitWizard relies on and links to services we do not control. Their terms apply to them, and we are not responsible for their content, availability or conduct.

## Service availability and warranties

To the extent permitted by law, FitWizard is provided “as is” and “as available,” without express or implied warranties. We cannot guarantee uninterrupted access, error-free operation or preservation of every record. Export a copy of any records you need to retain.

## Limitation of liability

To the extent permitted by applicable law, we disclaim liability for injury, loss or damage arising from your use of FitWizard or its plans. Nothing in these Terms excludes or limits liability or consumer rights that cannot lawfully be excluded or limited.

TO THE EXTENT THE LAW ALLOWS, WE ARE NOT LIABLE FOR INDIRECT, INCIDENTAL, SPECIAL, CONSEQUENTIAL OR PUNITIVE DAMAGES, OR FOR LOST DATA OR PROFITS, AND OUR TOTAL LIABILITY FOR ALL CLAIMS IS LIMITED TO THE GREATER OF WHAT YOU PAID US FOR FITWIZARD IN THE PREVIOUS 12 MONTHS OR 50 US DOLLARS.

## Indemnity

To the extent the law allows, you will defend and compensate the operator against third-party claims, losses and reasonable costs arising from your breach of these Terms, your unlawful use of the service or your violation of another person’s rights. This does not cover losses caused by our own wrongdoing.

## Changes, suspension and termination

We may revise these Terms and will update the revision date when we do. For material changes, the app will ask you to review and accept the new version; if you do not agree, stop using FitWizard. You may stop at any time. We may suspend or end access to the service, including for misuse, and may change or discontinue any feature.

## Governing law

These Terms are governed by the laws of the Commonwealth of Virginia, United States. They do not affect any mandatory protections you have under the laws that apply where you live.

## Resolving disputes

Before filing a claim, each side will describe it in writing and allow 30 days to resolve it informally. Claims that are not resolved will be brought in the state or federal courts of the place named under Governing law, and both sides accept those courts. Either side may use small claims court, and nothing here removes a right to sue where you live that the law does not allow you to waive.

## App stores

If you got the app from Apple or Google, these Terms are between you and the operator, not the store. The store has no duty to provide maintenance or support and is not responsible for claims about the app, including product liability, legal compliance or intellectual property claims. For the Apple version, your license is for Apple devices you own or control under Apple’s usage rules, Apple may refund the purchase price if the app fails to meet a warranty, and Apple and its subsidiaries may enforce these Terms as third-party beneficiaries.

You confirm that you are not in a country under a United States embargo or on a United States government list of restricted parties.

## General terms

If part of these Terms cannot be enforced, the rest remains in effect. Not enforcing a term is not a waiver. You may not transfer your rights under these Terms; the operator may transfer them with the service. We are not responsible for delays or failures beyond our reasonable control. Sections that by their nature should continue, including risk, warranties, liability, indemnity and disputes, survive termination. These Terms and the Privacy Policy are the whole agreement about FitWizard. The English version controls if translations differ, unless the law where you live requires otherwise.

## Service provider and contact

FitWizard is provided by Lincoln Ogden, Remote. Contact us at patch.linc@dotmail.com.
