import fs from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { ASSET_BASES, publishExerciseAsset } from './exercise-data-assets.mjs';

const API_URL = 'https://wger.de/api/v2/exerciseinfo/';
const PAGE_SIZE = 100;
const MAX_PAGE_COUNT = 30;
const MINIMUM_RECORD_COUNT = 200;
const PAGE_TIMEOUT_MS = 10_000;
const SUPPORTED_LOCALES = ['en', 'es', 'pt', 'de'];
export const WGER_LANGUAGE_BY_LOCALE = {
  de: 1,
  en: 2,
  es: 4,
  pt: 7,
};

function slugify(value) {
  return value
    .toLowerCase()
    .trim()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .replace(/-{2,}/g, '-');
}

function decodeHtmlEntities(value) {
  return value
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, ' ');
}

function stripHtml(value) {
  return decodeHtmlEntities(value)
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n')
    .replace(/<li>/gi, '• ')
    .replace(/<\/li>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/\s*\n\s*/g, '\n')
    .trim();
}

function formatLabel(value) {
  const normalized = value
    .replace(/^none \(bodyweight exercise\)$/i, 'Bodyweight')
    .replace(/^dumbbell$/i, 'Dumbbells')
    .replace(/^barbell$/i, 'Barbell')
    .replace(/^kettlebell$/i, 'Kettlebells');

  return normalized
    .split(/\s+/)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

function unique(values) {
  return Array.from(new Set(values.filter(Boolean)));
}

function getBestTranslation(translations) {
  const english = translations.find(
    (translation) =>
      translation.language === WGER_LANGUAGE_BY_LOCALE.en &&
      typeof translation.name === 'string' &&
      translation.name.trim() !== ''
  );

  if (english) return english;

  return (
    translations.find(
      (translation) => typeof translation.name === 'string' && translation.name.trim() !== ''
    ) ?? null
  );
}

export function getTranslationForLanguage(translations, languageId) {
  const namedTranslation = translations.find(
    (translation) =>
      translation.language === languageId &&
      typeof translation.name === 'string' &&
      translation.name.trim() !== ''
  );

  if (namedTranslation) return namedTranslation;

  return translations.find((translation) => translation.language === languageId) ?? null;
}

function normalizeAliases(translation) {
  return unique((translation.aliases ?? []).map((alias) => alias.alias?.trim?.() ?? ''));
}

export function normalizeLocalizedContent(translations) {
  return Object.fromEntries(
    SUPPORTED_LOCALES.map((locale) => {
      const translation = getTranslationForLanguage(translations, WGER_LANGUAGE_BY_LOCALE[locale]);

      if (!translation) return null;

      const name = translation.name?.trim?.() ?? '';
      const description = translation.description ? stripHtml(translation.description) : '';

      if (name === '' && description === '') return null;

      return [
        locale,
        {
          name,
          description,
          aliases: normalizeAliases(translation),
        },
      ];
    }).filter(Boolean)
  );
}

function normalizeRecord(record, generatedAt) {
  const translation = getBestTranslation(record.translations ?? []);
  if (!translation) throw new Error(`wger exercise ${record.id} has no usable name`);
  const localizedContent = normalizeLocalizedContent(record.translations ?? []);
  const aliases = unique(Object.values(localizedContent).flatMap((entry) => entry.aliases ?? []));
  const name = translation.name.trim();
  const description = translation.description ? stripHtml(translation.description) : '';
  const categoryName = record.category?.name?.trim() || 'Uncategorized';
  const primaryMuscles = unique(
    (record.muscles ?? []).map((muscle) => formatLabel(muscle.name_en || muscle.name || ''))
  );
  const secondaryMuscles = unique(
    (record.muscles_secondary ?? []).map((muscle) =>
      formatLabel(muscle.name_en || muscle.name || '')
    )
  );
  const equipment = unique((record.equipment ?? []).map((item) => formatLabel(item.name || '')));
  const imageUrls = unique(
    [...(record.images ?? [])]
      .sort((left, right) => Number(Boolean(right.is_main)) - Number(Boolean(left.is_main)))
      .map((image) => image.image)
  );

  return {
    id: `wger:${record.id}`,
    source: 'wger',
    sourceId: record.id,
    sourceUuid: record.uuid ?? null,
    slug: `${slugify(name) || `exercise-${record.id}`}-${record.id}`,
    name,
    description,
    category: {
      id: String(record.category?.id ?? slugify(categoryName)),
      name: categoryName,
      slug: slugify(categoryName) || `category-${record.id}`,
    },
    primaryMuscles,
    secondaryMuscles,
    equipment,
    imageUrl: imageUrls[0] ?? null,
    imageUrls,
    licenseInfo: record.license
      ? {
          id: String(record.license.id),
          fullName: record.license.full_name,
          shortName: record.license.short_name,
          url: record.license.url,
          author: record.license_author ?? null,
          authorHistory: Array.isArray(record.total_authors_history)
            ? record.total_authors_history.filter(Boolean)
            : [],
        }
      : null,
    aliases,
    localizedContent,
    searchText: [
      name,
      description,
      categoryName,
      primaryMuscles.join(' '),
      secondaryMuscles.join(' '),
      equipment.join(' '),
      aliases.join(' '),
      Object.values(localizedContent)
        .map((entry) => entry.name)
        .join(' '),
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase(),
    lastSyncedAt: generatedAt,
  };
}

async function fetchPage(offset) {
  // Always build our own request, even if a vendor pagination link changes.
  const url = new URL(API_URL);
  url.searchParams.set('limit', String(PAGE_SIZE));
  if (offset) url.searchParams.set('offset', String(offset));
  const response = await fetch(url.href, {
    headers: { Accept: 'application/json' },
    redirect: 'error',
    signal: AbortSignal.timeout(PAGE_TIMEOUT_MS),
  });

  if (!response.ok) throw new Error(`wger request failed: HTTP ${response.status}`);
  return response.json();
}

function validatePage(page, expectedCount) {
  if (
    !Number.isSafeInteger(page?.count) ||
    page.count < MINIMUM_RECORD_COUNT ||
    page.count > MAX_PAGE_COUNT * PAGE_SIZE ||
    (expectedCount !== undefined && expectedCount !== page.count) ||
    !Array.isArray(page.results) ||
    !page.results.length ||
    page.results.length > PAGE_SIZE
  ) {
    throw new Error('Invalid wger page or inconsistent catalog count');
  }
}

function validateNextLink(next, offset) {
  if (typeof next !== 'string') throw new Error('Incomplete wger catalog');
  const url = new URL(next, API_URL);
  const endpoint = new URL(API_URL);
  if (
    url.origin !== endpoint.origin ||
    url.pathname !== endpoint.pathname ||
    url.username ||
    url.password ||
    url.searchParams.get('offset') !== String(offset)
  ) {
    throw new Error('Unexpected wger pagination link');
  }
}

export async function fetchAllExercises() {
  const records = [];
  const ids = new Set();
  let expectedCount;

  for (let pageIndex = 0; pageIndex < MAX_PAGE_COUNT; pageIndex += 1) {
    const page = await fetchPage(records.length);
    validatePage(page, expectedCount);
    expectedCount = page.count;

    for (const record of page.results) {
      if (!Number.isSafeInteger(record?.id) || record.id <= 0 || ids.has(record.id)) {
        throw new Error('Invalid or duplicate wger exercise ID');
      }
      ids.add(record.id);
      records.push(record);
    }

    if (records.length === expectedCount && page.next === null) return records;
    if (records.length >= expectedCount) throw new Error('Unexpected extra wger records');
    validateNextLink(page.next, records.length);
  }

  throw new Error('wger pagination did not complete before the page limit');
}

function updateReport(report, { generatedAt, records }) {
  const withImage = records.filter((record) => record.imageUrl).length;
  // Only these four lines are generated. Fail before publishing if the template changed.
  const fields = [
    [/^Last generated: .+$/gm, `Last generated: ${generatedAt}`],
    [/^- Normalized record count: \d+$/gm, `- Normalized record count: ${records.length}`],
    [
      /^- Records with at least one image: \d+$/gm,
      `- Records with at least one image: ${withImage}`,
    ],
    [
      /^- Records without an image: \d+$/gm,
      `- Records without an image: ${records.length - withImage}`,
    ],
  ];

  for (const [pattern, line] of fields) {
    if (report.match(pattern)?.length !== 1) {
      throw new Error(`Missing or ambiguous snapshot report field: ${line.split(':')[0]}`);
    }
    report = report.replace(pattern, line);
  }
  return report;
}

export async function syncWgerSnapshot(rootDir = process.cwd()) {
  const reportPath = path.join(rootDir, 'docs/exercise-library-wger.md');
  const rawRecords = await fetchAllExercises();
  const generatedAt = new Date().toISOString();
  const records = rawRecords.map((record) => normalizeRecord(record, generatedAt));
  const payload = { generatedAt, records };
  const report = await fs.readFile(reportPath, 'utf8');
  const updatedReport = updateReport(report, payload);

  const snapshotFileName = await publishExerciseAsset({
    rootDir,
    base: ASSET_BASES.wgerSnapshot,
    value: payload,
  });
  await fs.writeFile(reportPath, updatedReport, 'utf8');
  return { snapshotFileName, recordCount: records.length };
}

const isDirectRun =
  process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1]);
if (isDirectRun) {
  syncWgerSnapshot()
    .then(({ recordCount, snapshotFileName }) => {
      process.stdout.write(
        `Generated wger snapshot with ${recordCount} records as public/exercise-data/${snapshotFileName}\n`
      );
    })
    .catch((error) => {
      console.error(error);
      process.exitCode = 1;
    });
}
