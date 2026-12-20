import type { ExerciseLibraryRecord } from './types';
import { variationGuides } from './variationGuides';

// The English label conflicts with the source's arm category, Spanish elbow title and pulley cue.
// Leave a changed feed alone so it can be reviewed again.
export function correctPulleyExercise(record: ExerciseLibraryRecord): ExerciseLibraryRecord {
  const { en, es } = record.localizedContent ?? {};
  const guide = variationGuides[record.id];
  if (
    record.id !== 'wger:1717' ||
    !guide ||
    record.name !== 'Neck extension' ||
    en?.name !== record.name ||
    es?.name !== 'Codo unilateral polea alta' ||
    record.category.slug !== 'arms' ||
    record.equipment.join() !== 'Cable Machine,SZ-Bar' ||
    record.primaryMuscles.join() !== 'Biceps' ||
    record.description !==
      'Unilateral triceps exercise with your back to the pulley, with the pulley at the top'
  )
    return record;

  return {
    ...record,
    name: guide.name,
    localizedContent: { ...record.localizedContent, en: { ...en, name: guide.name } },
    equipment: ['Cable Machine'],
    primaryMuscles: ['Triceps'],
    searchText: [guide.name, es.name, 'arms triceps cable machine'].join(' ').toLowerCase(),
  };
}

// Pinned names and existing tags must both match before changing library filters.
const equipmentReview = new Map<string, readonly [string, string, string]>([
  [
    'wger:2756',
    ['Hanging Leg Raise with Hip Lift on Rings (Custom)', 'Pull-up Bar', 'Gymnastic Rings'],
  ],
  ['wger:2638', ['FlexBar Tyler Twist', 'Bodyweight', 'FlexBar']],
  ['wger:2637', ['FlexBar Wrist Flexion', 'Bodyweight', 'FlexBar']],
  ['wger:2636', ['FlexBar Wrist Extension', 'Bodyweight', 'FlexBar']],
  ['wger:1527', ['Pendulum Squat', 'Bodyweight', 'Machine']],
  ['wger:146', ['Calf Press Using Leg Press Machine', '', 'Machine']],
  ['wger:148', ['Calf Raises on Hackenschmitt Machine', '', 'Machine']],
  ['wger:172', ['Crunches on Machine', '', 'Machine']],
  ['wger:258', ['Front pull wide', 'Barbell SZ-Bar', 'Cable Machine']],
  ['wger:259', ['Front Pull narrow', 'Barbell SZ-Bar', 'Cable Machine']],
  ['wger:375', ['Leg Press on Hackenschmidt Machine', '', 'Machine']],
  ['wger:379', ['Leverage Machine Chest Press', '', 'Machine']],
  ['wger:380', ['Leverage Machine Iso Row', '', 'Machine']],
  ['wger:477', ['Pull Ups on Machine', '', 'Machine']],
  ['wger:543', ['Shoulder Press, on Machine', '', 'Machine']],
  ['wger:556', ['Side Bends on Machine', 'Dumbbells', 'Machine']],
  ['wger:598', ['Smith Machine Close-grip Bench Press', '', 'Smith Machine']],
  ['wger:661', ['Triceps on Machine', '', 'Machine']],
  ['wger:925', ['Smith Machine Slight Incline Press', '', 'Smith Machine']],
  ['wger:926', ['Machine chest fly', '', 'Machine']],
  ['wger:1093', ['Rowing Machine', 'Bodyweight', 'Rowing Machine']],
  ['wger:1132', ['Machine glute extension', '', 'Machine']],
  ['wger:1143', ['Seated Back Extension Machine', '', 'Machine']],
  ['wger:1374', ['Rotary Torso Machine', '', 'Machine']],
  ['wger:1384', ['Pullover Machine', '', 'Machine']],
  ['wger:1424', ['Biceps Curl Machine', '', 'Machine']],
  ['wger:1466', ['Calf Raise using Hack Squat Machine', '', 'Machine']],
  ['wger:1508', ['High-Incline Smith Machine Press', '', 'Smith Machine']],
  ['wger:1526', ['Ski Machine', '', 'Machine']],
  ['wger:1575', ['Standing Dowel Shoulder press', 'Barbell', 'Dowel']],
  ['wger:1593', ['Smith Machine Split Squat', 'Barbell', 'Smith Machine']],
  ['wger:1653', ['Dumbbell Side Squat', '', 'Dumbbells']],
  ['wger:1694', ['Flat Machine Press', 'Bench', 'Machine']],
  ['wger:1723', ['Glute Kickback (Machine)', '', 'Machine']],
  ['wger:1725', ['Seated Row (Machine)', '', 'Machine']],
  ['wger:1744', ['Machine Side Lateral Raises', '', 'Machine']],
  ['wger:1747', ['Smith machine squat', '', 'Smith Machine']],
  ['wger:1748', ['Machine Hip Abduction', '', 'Machine']],
  ['wger:2633', ['Preacher Curl Machine', '', 'Machine']],
  ['wger:2711', ['Shoulder Press, on Machine (Custom)', '', 'Machine']],
  ['wger:2720', ['Seated Row (Machine) (Custom)', '', 'Machine']],
  ['wger:2723', ['Machine Incline Chest Press (Custom)', '', 'Machine']],
  ['wger:2733', ['Cable Cupping', '', 'Cable Machine']],
  ['wger:2734', ['Cable Back Pressure', '', 'Cable Machine']],
  ['wger:2735', ['Cable Side Pressure', '', 'Cable Machine']],
  ['wger:2736', ['Cable Wrist Pronation', '', 'Cable Machine']],
  ['wger:2737', ['Cable Wrist Supination', '', 'Cable Machine']],
] as const);

export function correctVariationEquipment(record: ExerciseLibraryRecord): ExerciseLibraryRecord {
  const change = equipmentReview.get(record.id);
  if (!change) return record;
  const [name, previous, equipment] = change;
  if (record.name !== name || record.equipment.join(' ') !== previous) return record;
  const tag = equipment.toLowerCase();
  const searchText = previous
    ? record.searchText.replace(previous.toLowerCase(), tag)
    : record.searchText + ' ' + tag;
  return { ...record, equipment: [equipment], searchText };
}

// Match the original English text as well as the ID so upstream edits take precedence.
const activityCopy = new Map<string, readonly [string, string]>([
  [
    'wger:527',
    [
      'Running or jogging outside in a park, on the tracks,...',
      'Run or jog outdoors in a park or on a track.',
    ],
  ],
  [
    'wger:529',
    [
      'Run and do some interval trainings such as hill repat, fartlek,..',
      'Alternate faster running with easy recovery periods. Try hill repeats or vary your pace on a flat route.',
    ],
  ],
  [
    'wger:908',
    [
      'Zone two Cardio for endurance, you should be able to speak while running',
      'Run at a steady pace that lets you speak comfortably.',
    ],
  ],
  [
    'wger:1104',
    [
      'Walking outdoor or indoor, try keeping a pace of at list 100 steps per minute.',
      'Walk indoors or outdoors. Try to maintain a pace of at least 100 steps per minute.',
    ],
  ],
  [
    'wger:1114',
    [
      'When creating a workout based on time, add this to add rest time in the program',
      'Add a rest period between timed exercises.',
    ],
  ],
  [
    'wger:1462',
    [
      'stand stable and throw normal straight punches',
      'Stand with your feet planted and throw straight punches.',
    ],
  ],
  ['wger:1574', ['• 800m Schwimmen in 20 Minuten', 'Swim 800 meters in 20 minutes.']],
]);

export function reviewActivityCopy(record: ExerciseLibraryRecord): ExerciseLibraryRecord {
  const entry = record.localizedContent?.en;
  const correction = activityCopy.get(record.id);
  if (!entry || !correction || entry.description !== correction[0]) return record;

  const description = correction[1];
  const localizedContent = { ...record.localizedContent, en: { ...entry, description } };
  if (record.id !== 'wger:1574' || entry.name !== 'Schwimmen')
    return { ...record, localizedContent };

  const name = 'Swimming';
  return {
    ...record,
    name,
    description,
    searchText: record.searchText + ' swimming swim 800 meters in 20 minutes',
    localizedContent: {
      ...localizedContent,
      de: localizedContent.de ?? entry,
      en: { ...entry, name, description },
    },
  };
}
