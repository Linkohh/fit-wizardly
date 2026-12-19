import { z } from 'zod';

// Only reviewed movement variants. Never match by a translated name or search rank.
const movements = new Map([
  ['wger:73', 'bench-press'],
  ['wger:320', 'jumping-jacks'],
  ['wger:996', 'mountain-climbers'],
  ['wger:1551', 'push-up'],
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
