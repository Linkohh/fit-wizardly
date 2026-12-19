import { z } from 'zod';

// Only reviewed movement variants. Never match by a translated name or search rank.
const movements = new Map([
  ['wger:73', 'bench-press'],
  ['wger:320', 'jumping-jacks'],
  ['wger:996', 'mountain-climbers'],
  ['wger:1551', 'push-up'],
  ['wger:1572', 'bird-dog'],
  ['wger:1938', 'cat-cow'],
  ['wger:1554', 'clap-push-ups'],
  ['wger:178', 'dead-bug'],
  ['wger:386', 'diamond-push-ups'],
  ['wger:235', 'flutter-kicks'],
  ['wger:265', 'glute-bridge'],
  ['wger:983', 'high-knees'],
  ['wger:1218', 'knee-push-ups'],
  ['wger:454', 'pike-push-ups'],
  ['wger:1091', 'plank-shoulder-tap'],
  ['wger:999', 'reverse-lunge'],
  ['wger:1740', 'single-leg-glute-bridge'],
  ['wger:152', 'chin-ups'],
  ['wger:501', 'ring-dips'],
  ['wger:1003', 'kettlebell-deadlift'],
  ['wger:1084', 'dumbbell-floor-press'],
  ['wger:1652', 'dumbbell-romanian-deadlift'],
  ['wger:1370', 'dumbbell-deadlift'],
  ['wger:1407', 'cossack-squat'],
  ['wger:713', 'wall-push-ups'],
  ['wger:636', 'superman'],
  ['wger:2689', 'v-ups'],
  ['wger:185', 'decline-bench-press-barbell'],
  ['wger:189', 'deficit-deadlift'],
  ['wger:272', 'hammer-curl'],
  ['wger:348', 'lateral-raise'],
  ['wger:283', 'hanging-leg-raise'],
  ['wger:308', 'incline-dumbbell-fly'],
  ['wger:1612', 'kettlebell-sumo-deadlift'],
  ['wger:1970', 'kettlebell-sumo-high-pull'],
  ['wger:1198', 'inverted-row'],
  ['wger:441', 'overhead-squat'],
  ['wger:456', 'pistol-squat'],
  ['wger:909', 'reverse-nordic-curl'],
  ['wger:630', 'sumo-deadlift'],
  ['wger:959', 'trx-row'],
  ['wger:1266', 'trx-tricep-extension'],
  ['wger:1683', 'zottman-curl'],
  ['wger:1545', 'archer-pull-ups'],
  ['wger:980', 'commando-pull-up'],
  ['wger:1380', 'band-pull-apart'],
  ['wger:1777', 'deficit-push-ups'],
  ['wger:257', 'front-squat'],
  ['wger:184', 'deadlift'],
  ['wger:507', 'romanian-deadlift'],
]);

export function demoMovement(id: string) {
  return movements.get(id);
}

export function demoSchema(movement: string) {
  return z.object({
    id: z.literal(movement),
    frames: z
      .array(
        z.object({
          url: z
            .string()
            .startsWith(`https://crossfitos.com/exercises/${movement}/`)
            .regex(/\.webp\?/),
        })
      )
      .max(120)
      .catch([]),
    clip: z.object({
      type: z.literal('video/mp4'),
      url: z.string().startsWith(`https://crossfitos.com/exercises/${movement}/clip.mp4?`),
    }),
    attribution: z.object({
      license: z.literal('CC-BY-SA-4.0'),
      text: z.string().trim().min(1).max(800),
    }),
    media_expires_at: z.iso.datetime().refine((value) => Date.parse(value) > Date.now() + 60_000),
  });
}

export type ExerciseDemo = z.infer<ReturnType<typeof demoSchema>>;
