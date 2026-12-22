import { readFile, writeFile } from 'node:fs/promises';
import {
  fetchAllExercises,
  WGER_LANGUAGE_BY_LOCALE,
  getTranslationForLanguage,
  normalizeLocalizedContent,
} from './sync-wger-snapshot.mjs';

const snapshot = JSON.parse(
  await readFile('public/exercise-data/wger-snapshot.3b62c20f.json', 'utf8')
);
const records = new Map((await fetchAllExercises()).map((record) => [record.id, record]));
const videos = JSON.parse(
  await readFile('src/features/exercise-library/videoCredits.json', 'utf8')
);
const credits = {};
const translations = {};
function sourceLink(value) {
  if (!value) return undefined;
  const url = new URL(value);
  if (url.protocol !== 'https:' || url.username || url.password)
    throw new Error('Check source link');
  return url.href;
}

function reviewTranslationCredits(record, current) {
  const currentText = normalizeLocalizedContent(current.translations);
  for (const [locale, content] of Object.entries(record.localizedContent)) {
    const source = getTranslationForLanguage(current.translations, WGER_LANGUAGE_BY_LOCALE[locale]);
    if (
      !source ||
      ![1, 2, 3].includes(source.license) ||
      currentText[locale]?.name !== content.name ||
      currentText[locale]?.description !== content.description
    ) {
      throw new Error('Review changed translation ' + record.id + ' ' + locale);
    }
    const author = source.license_author?.trim();
    const safeAuthor = author && !author.includes('@') ? author : '';
    if (
      String(source.license) !== record.licenseInfo.id ||
      (safeAuthor && safeAuthor !== record.licenseInfo.author)
    ) {
      translations[record.id + ':' + locale] = { license: source.license, author: safeAuthor };
    }
  }
}

for (const record of snapshot.records) {
  const current = records.get(record.sourceId);
  if (current?.uuid !== record.sourceUuid || String(current.license.id) !== record.licenseInfo.id) {
    throw new Error('Review changed exercise or license ' + record.id);
  }
  reviewTranslationCredits(record, current);
  const clip = videos[record.id];
  if (clip) {
    const video = current.videos.find((item) => item.id === clip.id);
    if (
      !video ||
      video.exercise !== record.sourceId ||
      clip.name !== record.name ||
      video.video !== `https://wger.de/media/exercise-video/${record.sourceId}/${clip.file}` ||
      video.license !== 2 ||
      video.license_author !== clip.author ||
      video.license_object_url ||
      video.license_author_url ||
      video.license_derivative_source_url ||
      video.license_title
    )
      throw new Error('Review changed video or credit ' + record.id);
  }
  for (const url of record.imageUrls) {
    const image = current.images.find((item) => item.image === url);
    if (!image || ![1, 2, 3].includes(image.license) || !Number.isSafeInteger(image.id)) {
      throw new Error('Review changed image or license ' + record.id);
    }
    const author = image.license_author?.trim();
    credits[url] = {
      id: image.id,
      license: image.license,
      source: sourceLink(image.license_object_url),
      creator: sourceLink(image.license_author_url),
      original: sourceLink(image.license_derivative_source_url),
      title: image.license_title || '',
      author: author && !author.includes('@') ? author : '',
    };
  }
}
async function publishCredits(name, data) {
  const output = Object.entries(data).map(
    ([key, entry]) => '  ' + JSON.stringify(key) + ': ' + JSON.stringify(entry)
  );
  await writeFile(
    'src/features/exercise-library/' + name + '.json',
    '{\n' + output.join(',\n') + '\n}\n'
  );
}
await publishCredits('imageCredits', credits);
await publishCredits('translationCredits', translations);
