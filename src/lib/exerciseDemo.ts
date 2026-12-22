import { z } from 'zod';

// Only reviewed movement variants. Never match by a translated name or search rank.
const movements = new Map([
  ['wger:73', 'bench-press'],
  ['wger:2700', 'bench-press'],
  ['wger:320', 'jumping-jacks'],
  ['wger:1314', 'jumping-jacks'],
  ['wger:996', 'mountain-climbers'],
  ['wger:1551', 'push-up'],
  ['wger:1572', 'bird-dog'],
  ['wger:2753', 'bird-dog'],
  ['wger:1938', 'cat-cow'],
  ['wger:1554', 'clap-push-ups'],
  ['wger:178', 'dead-bug'],
  ['wger:2752', 'dead-bug'],
  ['wger:386', 'diamond-push-ups'],
  ['wger:235', 'flutter-kicks'],
  ['wger:265', 'glute-bridge'],
  ['wger:983', 'high-knees'],
  ['wger:1218', 'knee-push-ups'],
  ['wger:454', 'pike-push-ups'],
  ['wger:1091', 'plank-shoulder-tap'],
  ['wger:1651', 'reverse-lunge'],
  ['wger:1740', 'single-leg-glute-bridge'],
  ['wger:152', 'chin-ups'],
  ['wger:1292', 'chin-ups'],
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
  ['wger:979', 'hanging-leg-raise'],
  ['wger:308', 'incline-dumbbell-fly'],
  ['wger:1612', 'kettlebell-sumo-deadlift'],
  ['wger:1970', 'kettlebell-sumo-high-pull'],
  ['wger:1198', 'inverted-row'],
  ['wger:441', 'overhead-squat'],
  ['wger:456', 'pistol-squat'],
  ['wger:909', 'reverse-nordic-curl'],
  ['wger:630', 'sumo-deadlift'],
  ['wger:959', 'trx-row'],
  ['wger:674', 'trx-row'],
  ['wger:1266', 'trx-tricep-extension'],
  ['wger:1683', 'zottman-curl'],
  ['wger:1545', 'archer-pull-ups'],
  ['wger:980', 'commando-pull-up'],
  ['wger:1380', 'band-pull-apart'],
  ['wger:1777', 'deficit-push-ups'],
  ['wger:257', 'front-squat'],
  ['wger:184', 'deadlift'],
  ['wger:507', 'romanian-deadlift'],
  ['wger:1700', 'romanian-deadlift'],
  ['wger:2710', 'romanian-deadlift'],
  ['wger:132', 'burpees'],
  ['wger:194', 'dips'],
  ['wger:2706', 'dips'],
  ['wger:294', 'hip-thrust'],
  ['wger:2751', 'hip-thrust'],
  ['wger:331', 'kettlebell-swing'],
  ['wger:9', 'kettlebell-swing'],
  ['wger:960', 'kettlebell-swing'],
  ['wger:371', 'leg-press'],
  ['wger:2749', 'leg-press'],
  ['wger:423', 'muscle-ups'],
  ['wger:495', 'reverse-curl'],
  ['wger:599', 'snatch'],
  ['wger:615', 'squat'],
  ['wger:650', 'thruster'],
  ['wger:984', 'lunge'],
  ['wger:1907', 'lunge'],
  ['wger:1324', 'lunge'],
  ['wger:1104', 'walking'],
  ['wger:1117', 'seated-cable-row'],
  ['wger:1284', 'pseudo-planche-push-ups'],
  ['wger:1289', 'seated-dumbbell-curl'],
  ['wger:1360', 'double-kettlebell-clean-and-press'],
  ['wger:1366', 'dumbbell-split-squat'],
  ['wger:1377', 'torso-twists'],
  ['wger:1409', 'dragon-flag'],
  ['wger:1411', 'heel-touches'],
  ['wger:1438', 'clean'],
  ['wger:1465', 'spider-curl'],
  ['wger:1509', 'cable-tricep-kickback'],
  ['wger:1523', 'sled-push'],
  ['wger:1524', 'battle-ropes'],
  ['wger:1531', 'cable-curl'],
  ['wger:1593', 'smith-machine-split-squat'],
  ['wger:1640', 'dumbbell-front-squat'],
  ['wger:1650', 'dumbbell-side-bend'],
  ['wger:577', 'dumbbell-side-bend'],
  ['wger:1188', 'dumbbell-side-bend'],
  ['wger:1684', 'dumbbell-thruster'],
  ['wger:1747', 'smith-machine-squat'],
  ['wger:1904', 'pec-deck'],
  ['wger:135', 'pec-deck'],
  ['wger:2702', 'pec-deck'],
  ['wger:1947', 'dumbbell-snatch'],
  ['wger:2661', 'dumbbell-calf-raise'],
  ['wger:2674', 'captains-chair-knee-raise'],
  ['wger:2747', 'rope-climb'],
  ['wger:84', 'reverse-grip-bent-over-row'],
  ['wger:204', 'incline-db-curl'],
  ['wger:237', 'cable-fly'],
  ['wger:513', 't-bar-row'],
  ['wger:627', 'stiff-leg-deadlift'],
  ['wger:694', 'dumbbell-upright-row'],
  ['wger:1111', 'incline-push-ups'],
  ['wger:1112', 'decline-push-up'],
  ['wger:1205', 'dumbbell-wrist-curl'],
  ['wger:1228', 'close-grip-db-bench-press'],
  ['wger:1283', 'chest-supported-db-row'],
  ['wger:1312', 'bodyweight-squat'],
  ['wger:1435', 'scapular-pull-ups'],
  ['wger:1502', 'cross-body-hammer-curl'],
  ['wger:1670', 'leg-swing-front-to-back'],
  ['wger:1695', 'wide-grip-pull-ups'],
  ['wger:1696', 'neutral-grip-pull-ups'],
  ['wger:1729', 'cable-external-rotation'],
  ['wger:1730', 'cable-lateral-raise'],
  ['wger:1772', 'reverse-crunches'],
  ['wger:1964', 'wide-grip-push-ups'],
  ['wger:1968', 'one-arm-dumbbell-shoulder-press'],
  ['wger:2633', 'machine-preacher-curl'],
  ['wger:2707', 'hanging-leg-raise'],
]);

const poses = new Map([
  ['wger:458', 'plank'],
  ['wger:1307', 'plank'],
  ['wger:500', 'reverse-plank'],
  ['wger:1001', 'high-plank'],
  ['wger:1002', 'childs-pose'],
  ['wger:1245', 'front-lever'],
  ['wger:1408', 'wall-sit'],
  ['wger:1450', 'cobra-stretch'],
  ['wger:1452', 'knee-to-chest-stretch'],
  ['wger:1742', 'back-lever'],
  ['wger:1843', 'butterfly-stretch'],
  ['wger:1872', 'pigeon-stretch'],
  ['wger:2774', 'pigeon-stretch'],
  ['wger:2656', 'happy-baby'],
]);

const poseSlugs = new Set(poses.values());

export function demoMovement(id: string) {
  return movements.get(id) ?? poses.get(id);
}

export const demoQuery = z
  .string()
  .trim()
  .min(2)
  .max(80)
  .regex(/^[\p{L}\p{M}\p{N} ()'’.,&+/-]+$/u);
export const demoSlug = z
  .string()
  .max(120)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
export const demoResults = z
  .array(
    z.object({
      id: demoSlug,
      name: z.string().trim().min(1).max(160),
      motion: z.enum(['rep', 'still']),
    })
  )
  .max(10);
export type DemoChoice = z.infer<typeof demoResults>[number];

export function demoSchema(movement: string, motion?: DemoChoice['motion']) {
  const pose = motion ? motion === 'still' : poseSlugs.has(movement);
  const base = `https://crossfitos.com/exercises/${movement}/`;
  const common = z.object({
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
    attribution: z.object({
      license: z.literal('CC-BY-SA-4.0'),
      text: z.string().trim().min(1).max(800),
    }),
    media_expires_at: z.iso.datetime().refine((value) => Date.parse(value) > Date.now() + 60_000),
  });
  if (pose) {
    const angle = (view: string) =>
      z.object({ url: z.string().startsWith(base + view + '.webp?') });
    return common.extend({
      motion: z.literal('still'),
      frames: z.tuple([angle('left'), angle('start'), angle('right')]),
    });
  }
  return common.extend({
    motion: z.literal('rep').default('rep'),
    clip: z.object({
      type: z.literal('video/mp4'),
      url: z.string().startsWith(`https://crossfitos.com/exercises/${movement}/clip.mp4?`),
    }),
  });
}

export type ExerciseDemo = z.infer<ReturnType<typeof demoSchema>>;
