# Performance Baseline

How to reproduce: `npm run build && npm run bundle:report`. The report lists the
files `dist/index.html` references, which is what the browser must download
before the app can start.

## Baseline: 2026-11-13

- Commit: `09e0921` (`preview_b`), measured on branch `LinC/quality-of-life`
- Initial-chunk total: **5 files, 1290.5 KB raw / 337.4 KB gzip**

| Initial chunk | Raw | Gzip |
|---|---|---|
| `index-*.js` | 193.1 KB | 61.4 KB |
| `vendor-react-*.js` | 250.7 KB | 81.6 KB |
| `vendor-ui-*.js` | 347.8 KB | 110.0 KB |
| `vendor-data-*.js` | 123.9 KB | 36.5 KB |
| `index-*.css` | 375.0 KB | 47.9 KB |

Not in the initial load (fetched on demand): `vendor-charts`, `vendor-pdf`.

### Lighthouse (mobile, https://fitswizardbeta.vercel.app)

Pending: run by owner. Record Performance score, LCP, TBT and JS transferred here.

| Metric | Value |
|---|---|
| Performance score | pending |
| LCP | pending |
| TBT | pending |
| JS transferred | pending |

## Task 3 (lazy-load chart components): skipped

The plan runs Task 3 only if `vendor-charts` is in the initial chunk list. It is
not: every page that renders a chart is already a lazy route, so the chart
library is only downloaded when one of those pages opens. No change was needed.

## After the quality-of-life pass: 2026-11-13

- Branch `LinC/quality-of-life`
- Initial-chunk total: **5 files, 1294.3 KB raw / 338.4 KB gzip** (baseline 1290.5 KB / 337.4 KB)

| Initial chunk | Before (gzip) | After (gzip) |
|---|---|---|
| `index-*.js` | 61.4 KB | 62.3 KB |
| `vendor-react-*.js` | 81.6 KB | 81.6 KB |
| `vendor-ui-*.js` | 110.0 KB | 110.0 KB |
| `vendor-data-*.js` | 36.5 KB | 36.5 KB |
| `index-*.css` | 47.9 KB | 47.9 KB |

The initial load grew by about 1 KB gzip. That is the new translation strings
(all four locales ship in the main chunk) and small helpers. This pass did not
make the first load smaller: the only planned load-time change (Task 3) did not
apply. The largest remaining items in the initial load are `vendor-ui` and the
CSS file.

Exercise search: the same live search run twice made 2 requests before and 1
after (counted in `searchCache.test.ts` with a mocked fetch, not in the browser).

## Exercise library load: 2026-12-02

Lab run of `/exercises` with `scripts/measure-exercise-library.mjs`: Chromium,
390x844 viewport, 4x CPU throttle, wger proxy stubbed (885 records, 9 pages,
150 ms per page). Compared on the same machine, two runs each. These are not
real-device numbers; use them to compare builds, not as absolute figures.

| Metric | Before (`dd550e3`) | After S1 + S2 | After S3 (hashed, compact) |
|---|---|---|---|
| Warm reload: snapshot downloads | 1 | **0** | **0** |
| Warm reload: wger proxy calls | 9 | **0** | **0** |
| Cold load: snapshot bytes | 2.25 MB | 2.25 MB | **1.86 MB** |
| Legacy file bytes (when loaded) | 1.60 MB | 1.60 MB | **1.44 MB** |
| Cold first card (ms) | 1396-1584 | 1474-1532 | 1413-1462 |
| Warm first card (ms) | 1434-1562 | 1149-1207 | 1190-1219 |
| Typing "bench press 12", avg per key (ms) | 46-51 | 42-52 | 46 |

How to read it:
- The big wins are structural: a warm reload no longer downloads the snapshot or
  re-crawls wger. Real-world savings are larger than shown, because the stub
  returns small records (about 650 KB for 9 pages) and answers in 150 ms.
- Cold first card and typing time did not change in a way that is bigger than the
  run-to-run spread. The fake records are small, so the filter cost this test
  sees is low. Do not claim a typing speed-up from these numbers.
- Compacting the JSON (no pretty-print) saves about 0.55 MB across both files.

## Exercise library: final results after the optimization work (2026-12-02)

Same lab setup as above (`scripts/measure-exercise-library.mjs`: Chromium, 390x844, 4x CPU throttle, stubbed wger proxy with 885 records over 9 pages and 150 ms per page). The original commit (`dd550e3`) and the final build were measured one after the other on the same machine, 3-4 runs each. This machine was noisier and slower in this session than in the table above, so compare numbers **within** a row, not against the earlier table. Lab numbers, not real devices.

| Metric | Original | Final |
|---|---|---|
| Warm reload: snapshot downloads | 1 | **0** |
| Warm reload: wger catalog requests | 9 | **0** |
| Warm reload: first card (ms) | 2252-2395 | **1426-1793** |
| Cold load: snapshot bytes | 2.25 MB | **1.86 MB** |
| Cold load: catalog sync, navigation to last page (ms) | 3741-4590 | **2939-3217** |
| Cold load: first card (ms) | 1922-2562 | 1885-2144 |

Typing "bench press 12" into the search box, average time per keystroke until the next paint:

| Catalog used for typing | Original (ms) | Final (ms) | Worst keystrokes (p90) |
|---|---|---|---|
| **Real shipped catalog** (885 exercises, `MEASURE_REAL_CATALOG=1`) | 96-138 | **68-108** | original 200-307, final 84-145 |
| Stub catalog (every name contains "bench press", so every keystroke ranks all 885) | 49-73 | 69-84 | original 72-105, final 97-151 |

Reading the typing numbers honestly:
- On the real catalog the new page is faster and noticeably steadier, mainly because it shows 12 cards instead of 24, defers the list update behind the input, and no longer re-renders every card on each change.
- The stub catalog is a worst case for the new ranked search, because it scores and sorts all 885 records for every key. There the new code is about 10-15 ms slower per key than a plain substring filter. It stays inside the 100 ms average budget but its worst keystrokes (up to about 150 ms under 4x throttling) go over it. Real queries match far fewer exercises, so the real-catalog row is the better guide.
- Removing the deferred list update made typing clearly worse (about 95-100 ms average, spikes above 200 ms), so the deferral stays.
- The search index is now built while the browser is idle, as soon as the catalog arrives, so the first keystroke no longer pays for it.
- The measure script has a "first keystroke" figure for exactly that reason.

What was not measured: a real phone, the live wger API (the sandbox cannot reach it), and the service worker image cache (not added; see docs/exercise-library-wger.md).
