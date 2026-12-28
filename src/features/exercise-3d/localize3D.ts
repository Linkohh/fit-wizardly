import { slugify } from '@/features/exercise-library/utils';

type Translate = (key: string, options: { defaultValue: string }) => string;

/** Translated 3D muscle name; unknown names keep the clip's English text. */
export function localizeMuscle(t: Translate, name: string): string {
  return t(`motion3d.muscles.${slugify(name)}`, { defaultValue: name });
}

/** Translated mistake cue; unknown cues keep the clip's English text. */
export function localizeMistake(t: Translate, label: string): string {
  return t(`motion3d.mistakes.${slugify(label)}`, { defaultValue: label });
}
