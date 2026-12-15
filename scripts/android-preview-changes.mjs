// Decides whether a preview_b push changes anything testers would install.
// It compares against the published APK's commit, not the previous push, so a
// docs push that follows an unpublished code push still ships that code.
import { execFileSync } from 'node:child_process';
import { appendFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// The compare API lists at most 300 files.
const FILE_LIMIT = 300;
const isDocumentation = (file) => file.startsWith('docs/') || file.endsWith('.md');

export function needsPreviewBuild(files) {
  if (!files?.length || files.length >= FILE_LIMIT) return true;
  return !files.every(isDocumentation);
}

export function publishedCommit(notes) {
  return /\/commit\/([0-9a-f]{40})\b/.exec(notes)?.[1] ?? null;
}

function changedSincePublished(repository, head) {
  const gh = (...args) => execFileSync('gh', ['api', ...args], { encoding: 'utf8' });
  const notes = gh(`repos/${repository}/releases/tags/android-preview-b`, '--jq', '.body');
  const base = publishedCommit(notes);
  if (!base) return null;
  const comparison = JSON.parse(gh(`repos/${repository}/compare/${base}...${head}`));
  if (comparison.status !== 'ahead') return null;
  // A file renamed into docs/ still counts as a change to where it came from.
  return comparison.files.flatMap((file) =>
    [file.filename, file.previous_filename].filter(Boolean),
  );
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { GITHUB_REPOSITORY, GITHUB_SHA, GITHUB_OUTPUT } = process.env;
  let files = null;
  try {
    files = changedSincePublished(GITHUB_REPOSITORY, GITHUB_SHA);
  } catch (error) {
    process.stderr.write(`Could not compare with the published build. ${error.message}\n`);
  }
  const needed = needsPreviewBuild(files);
  process.stdout.write(`Android preview build needed: ${needed}\n`);
  if (GITHUB_OUTPUT) appendFileSync(GITHUB_OUTPUT, `needed=${needed}\n`);
}
