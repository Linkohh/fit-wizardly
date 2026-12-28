import { slugify } from '@/features/exercise-library/utils';
import { movementId } from '@/lib/equipmentRules';

/**
 * Hand-reviewed mapping from FitWizard exercise `id` or `slug` to pinned
 * 3D clip IDs in `catalog.json` (`cihataykas/talktofit-3d-exercises` @ f28f0b3).
 *
 * Candidates are suggested by `scripts/suggest-3d-motion-map.mjs` and approved
 * manually so ambiguous movements are never attached automatically.
 */
export const EXERCISE_3D_MOTION_MAP: Readonly<Record<string, string>> = {
  // Squat & knee-dominant staples
  'wger:615': 'barbell-squat',
  'wger:1747': 'smith-machine-squat',
  'wger:203': 'dumbbell-goblet-squat',
  'wger:456': 'pistol-squat',
  'wger:1407': 'cossack-squat',
  'wger:1408': 'wall-sit',
  'wger:1935': 'belt-squat',
  'wger:371': 'machine-leg-press',
  'wger:2677': 'single-leg-press',
  'wger:369': 'machine-leg-extension',
  'wger:2709': 'machine-leg-extension',
  'wger:1706': 'bulgarian-split-squat',
  'wger:2750': 'bulgarian-split-squat',
  'wger:984': 'forward-lunge',
  'wger:205': 'dumbbell-alternating-forward-lunge',
  'wger:206': 'dumbbell-walking-lunges',
  'wger:802': 'barbell-walking-lunge',

  // Hinge & posterior chain staples
  'wger:184': 'barbell-deadlift',
  'wger:189': 'deficit-deadlift',
  'wger:630': 'sumo-deadlift',
  'wger:507': 'barbell-romanian-deadlift',
  'wger:1700': 'barbell-romanian-deadlift',
  'wger:2710': 'barbell-romanian-deadlift',
  'wger:1370': 'dumbbell-deadlift',
  'wger:960': 'kettlebell-swing',
  'wger:1612': 'kettlebell-sumo-deadlift',
  'wger:294': 'barbell-hip-thrust',
  'wger:2751': 'barbell-hip-thrust',
  'wger:1234': 'dumbbell-single-leg-hip-thrust',
  'wger:265': 'glute-bridge',
  'wger:1740': 'single-leg-glute-bridge',
  'wger:365': 'lying-leg-curl',
  'wger:366': 'seated-leg-curl',
  'wger:2708': 'seated-leg-curl',

  // Horizontal press staples
  'wger:73': 'barbell-bench-press',
  'wger:76': 'barbell-close-grip-bench-press',
  'wger:185': 'decline-barbell-bench-press',
  'wger:498': 'reverse-grip-barbell-bench-press',
  'wger:598': 'smith-machine-close-grip-bench-press',
  'wger:75': 'dumbbell-bench-press',
  'wger:537': 'dumbbell-incline-bench-press',
  'wger:186': 'dumbbell-decline-bench-press',
  'wger:1551': 'push-up',
  'wger:1964': 'wide-push-up',
  'wger:386': 'diamond-push-ups',
  'wger:1218': 'bodyweight-knee-push-ups',
  'wger:194': 'parallel-bar-dips',

  // Vertical press & shoulder staples
  'wger:566': 'barbell-overhead-press',
  'wger:567': 'standing-dumbbell-overhead-press',
  'wger:20': 'arnold-press',
  'wger:346': 'landmine-press',
  'wger:348': 'dumbbell-lateral-raise',
  'wger:2724': 'dumbbell-lateral-raise',
  'wger:1654': 'machine-lateral-raise',

  // Pull & back staples
  'wger:475': 'pull-ups',
  'wger:2715': 'pull-ups',
  'wger:1695': 'wide-grip-pull-up',
  'wger:1696': 'neutral-grip-pull-up',
  'wger:1510': 'neutral-grip-lat-pulldown',
  'wger:1972': 'single-arm-lat-pulldown',
  'wger:2722': 'single-arm-lat-pulldown',
  'wger:83': 'barbell-bent-over-row',
  'wger:1698': 'barbell-bent-over-row-overhand',
  'wger:84': 'underhand-barbell-row',
  'wger:1117': 'machine-seated-cable-row',
  'wger:1304': 'meadows-row',

  // Arms staples
  'wger:91': 'barbell-curl',
  'wger:92': 'dumbbell-curl',
  'wger:1931': 'dumbbell-curl',
  'wger:272': 'dumbbell-hammer-curl',
  'wger:204': 'dumbbell-incline-curl',
  'wger:202': 'dumbbell-concentration-curl',
  'wger:1465': 'spider-curl',
  'wger:1493': 'bayesian-curl',
  'wger:1683': 'zottman-curl',
  'wger:51': 'barbell-wrist-curl',
  'wger:660': 'cable-bar-pushdown',
  'wger:805': 'cable-bar-pushdown',
  'wger:1509': 'cable-tricep-kickback',

  // Core & stability staples
  'wger:458': 'front-plank-on-elbows',
  'wger:167': 'crunches',
  'wger:2704': 'crunches',
  'wger:1412': 'bicycle-crunches',
  'wger:1772': 'reverse-crunch',
  'wger:1194': 'pallof-press',
  'wger:1572': 'bird-dog',
  'wger:2753': 'bird-dog',
  'wger:2752': 'dead-bug',
  'wger:1529': 'toes-to-bar',

  // Legacy & bundled fallback slugs / IDs
  'barbell-squat': 'barbell-squat',
  'bodyweight-squat': 'bodyweight-squat',
  'front-squat': 'front-squat',
  'dumbbell-goblet-squat': 'dumbbell-goblet-squat',
  'bulgarian-split-squat': 'bulgarian-split-squat',
  'walking-lunge': 'walking-lunge',
  'glute-bridge': 'glute-bridge',
  'barbell-hip-thrust': 'barbell-hip-thrust',
  'barbell-deadlift': 'barbell-deadlift',
  'barbell-romanian-deadlift': 'barbell-romanian-deadlift',
  'kettlebell-swing': 'kettlebell-swing',
  'barbell-bench-press': 'barbell-bench-press',
  bench_press: 'barbell-bench-press',
  'dumbbell-bench-press': 'dumbbell-bench-press',
  dumbbell_bench_press: 'dumbbell-bench-press',
  'push-up': 'push-up',
  push_up: 'push-up',
  'pike-push-up': 'pike-push-up',
  'barbell-overhead-press': 'barbell-overhead-press',
  'dumbbell-lateral-raise': 'dumbbell-lateral-raise',
  'lat-pulldown': 'lat-pulldown',
  'inverted-row': 'inverted-row',
  'barbell-curl': 'barbell-curl',
  'dumbbell-curl': 'dumbbell-curl',
  'dumbbell-hammer-curl': 'dumbbell-hammer-curl',
  'standing-calf-raise': 'standing-calf-raise-machine',
  'rkc-plank': 'rkc-plank',
  'dead-bug': 'dead-bug',
  'bird-dog': 'bird-dog',
  'hollow-body-hold': 'hollow-body-hold',
  'pallof-press': 'pallof-press',

  // Movement families from `src/lib/equipmentRules.ts` (plan & logger exercises).
  // Only families with a clip of the same movement and equipment are listed.
  incline_bench: 'barbell-incline-bench-press',
  close_grip_barbell_bench_press: 'barbell-close-grip-bench-press',
  incline_dumbbell_press: 'dumbbell-incline-bench-press',
  dumbbell_bench_press_with_neutral_grip: 'neutral-grip-dumbbell-bench-press',
  smith_machine_bench_press: 'smith-machine-bench-press',
  machine_bench_press: 'machine-chest-press',
  incline_push_up: 'incline-push-up',
  decline_push_up: 'decline-push-up',
  barbell_row: 'barbell-bent-over-row',
  barbell_rear_delt_row: 'barbell-rear-delt-row',
  dumbbell_row: 'dumbbell-single-arm-row',
  bent_over_two_dumbbell_row: 'dumbbell-row-bilateral',
  seated_cable_row: 'machine-seated-cable-row',
  face_pull: 'cable-rope-face-pulls',
  lat_pulldown: 'lat-pulldown',
  pull_up: 'pull-ups',
  chinup: 'chin-ups',
  overhead_press: 'barbell-overhead-press',
  dumbbell_shoulder_press: 'standing-dumbbell-overhead-press',
  pike_pushup: 'pike-push-up',
  leg_press: 'machine-leg-press',
  smith_machine_squat: 'smith-machine-squat',
  squat: 'barbell-squat',
  front_squat: 'front-squat',
  bodyweight_squat: 'bodyweight-squat',
  cossack_squat: 'cossack-squat',
  squat_jump: 'jump-squats',
  goblet_squat: 'dumbbell-goblet-squat',
  deadlift: 'barbell-deadlift',
  romanian_deadlift: 'barbell-romanian-deadlift',
  hip_thrust: 'barbell-hip-thrust',
  barbell_glute_bridge: 'barbell-glute-bridge',
  kettlebell_swing: 'kettlebell-swing',
  single_leg_rdl: 'single-leg-dumbbell-romanian-deadlift',
  glute_bridge: 'glute-bridge',
  band_good_morning: 'band-good-morning',
  walking_lunge: 'walking-lunge',
  bulgarian_split_squat: 'bulgarian-split-squat',
  farmers_carry: 'dumbbell-farmer-carry',
  russian_twist_basic: 'bodyweight-russian-twist',
  bicycle_crunch: 'bicycle-crunches',
  plank: 'front-plank-on-elbows',
  crunch: 'crunches',
  dead_bug: 'dead-bug',
  bird_dog_basic: 'bird-dog',
  hollow_body_hold: 'hollow-body-hold',
  barbell_curl: 'barbell-curl',
  barbell_shrug: 'barbell-shrug',
  dumbbell_curl: 'dumbbell-curl',
  hammer_curl: 'dumbbell-hammer-curl',
  lateral_raise: 'dumbbell-lateral-raise',
  tricep_pushdown: 'cable-bar-pushdown',
  cable_crunch: 'kneeling-cable-crunch',
  hanging_leg_raise: 'hanging-leg-raise',
  seated_leg_curl: 'seated-leg-curl',
  leg_curl: 'lying-leg-curl',
  leg_extensions: 'machine-leg-extension',
  seated_calf_raise: 'seated-calf-raise',
  butterfly: 'machine-pec-fly',
  clamshells: 'banded-clamshell',

  // Reviewed catalog matches: the same movement and the same equipment as the clip.
  ab_crunch_machine: 'machine-crunch', // Ab Crunch Machine
  anti_gravity_press: 'anti-gravity-press', // Anti-Gravity Press
  arnold_dumbbell_press: 'arnold-press', // Arnold Dumbbell Press
  ball_leg_curl: 'stability-ball-leg-curl', // Ball Leg Curl
  band_assisted_pull_up: 'band-assisted-pull-up', // Band Assisted Pull-Up
  barbell_deadlift: 'barbell-deadlift', // Barbell Deadlift
  barbell_full_squat: 'barbell-squat', // Barbell Full Squat
  barbell_hack_squat: 'barbell-hack-squat', // Barbell Hack Squat
  barbell_hip_thrust: 'barbell-hip-thrust', // Barbell Hip Thrust
  barbell_incline_bench_press_medium_grip: 'barbell-incline-bench-press', // Barbell Incline Bench Press - Medium Grip
  barbell_squat: 'barbell-squat', // Barbell Squat
  barbell_walking_lunge: 'barbell-walking-lunge', // Barbell Walking Lunge
  bench_dips: 'bench-dips', // Bench Dips
  bent_over_barbell_row: 'barbell-bent-over-row', // Bent Over Barbell Row
  bicep_curl: 'barbell-curl', // Barbell Bicep Curl
  bird_dog: 'bird-dog', // Bird Dog
  box_jump: 'box-jump', // Box Jump
  cable_chest_press: 'cable-chest-press', // Cable Chest Press
  cable_fly: 'cable-pec-fly', // Cable Fly
  cable_hammer_curls_rope_attachment: 'cable-rope-hammer-curl', // Cable Hammer Curls - Rope Attachment
  cable_rear_delt_fly: 'cable-crossover-rear-delt-fly', // Cable Rear Delt Fly
  cable_rope_overhead_triceps_extension: 'cable-rope-overhead-tricep-extension', // Cable Rope Overhead Triceps Extension
  cable_wrist_curl: 'cable-wrist-curl', // Cable Wrist Curl
  calf_press: 'calf-press', // Calf Press
  clean_and_jerk: 'barbell-clean-and-jerk', // Clean and Jerk
  clean_and_press: 'barbell-clean-and-press', // Clean and Press
  close_grip_standing_barbell_curl: 'close-grip-barbell-curl', // Close-Grip Standing Barbell Curl
  concentration_curls: 'dumbbell-concentration-curl', // Concentration Curls
  cross_body_hammer_curl: 'cross-body-hammer-curl', // Cross Body Hammer Curl
  crunches: 'crunches', // Crunches
  cuban_press: 'cuban-press', // Cuban Press
  decline_barbell_bench_press: 'decline-barbell-bench-press', // Decline Barbell Bench Press
  decline_bench: 'decline-barbell-bench-press', // Decline Bench Press
  decline_crunch: 'decline-crunch', // Decline Crunch
  decline_dumbbell_bench_press: 'dumbbell-decline-bench-press', // Decline Dumbbell Bench Press
  decline_dumbbell_flyes: 'dumbbell-decline-chest-fly', // Decline Dumbbell Flyes
  decline_smith_press: 'smith-machine-decline-bench-press', // Decline Smith Press
  deficit_deadlift: 'deficit-deadlift', // Deficit Deadlift
  dip_machine: 'machine-dips', // Dip Machine
  drag_curl: 'barbell-drag-curl', // Drag Curl
  dumbbell_bicep_curl: 'dumbbell-curl', // Dumbbell Bicep Curl
  dumbbell_flyes: 'dumbbell-chest-fly', // Dumbbell Flyes
  dumbbell_lying_one_arm_rear_lateral_raise: 'dumbbell-lying-single-arm-rear-lateral-raise', // Dumbbell Lying One-Arm Rear Lateral Raise
  dumbbell_one_arm_upright_row: 'dumbbell-single-arm-upright-row', // Dumbbell One-Arm Upright Row
  dumbbell_side_bend: 'dumbbell-side-bend', // Dumbbell Side Bend
  dumbbell_squat: 'dumbbell-squat', // Dumbbell Squat
  external_rotation_with_band: 'band-external-rotation', // External Rotation with Band
  external_rotation_with_cable: 'cable-external-rotation', // External Rotation with Cable
  ez_bar_skullcrusher: 'ez-bar-skullcrusher', // EZ-Bar Skullcrusher
  flat_bench_cable_flyes: 'cable-bench-chest-fly', // Flat Bench Cable Flyes
  floor_press: 'barbell-floor-press', // Floor Press (barbell)
  front_cable_raise: 'cable-front-raise', // Front Cable Raise
  front_dumbbell_raise: 'dumbbell-front-raise', // Front Dumbbell Raise
  front_incline_dumbbell_raise: 'dumbbell-incline-front-raise', // Front Incline Dumbbell Raise
  front_plate_raise: 'plate-front-raise', // Front Plate Raise
  front_raise_and_pullover: 'front-raise-and-pullover', // Front Raise And Pullover
  front_two_dumbbell_raise: 'dumbbell-front-raise', // Front Two-Dumbbell Raise
  frontal_raise: 'dumbbell-front-raise', // Front Raise
  good_morning: 'good-mornings', // Good Morning
  hammer_curls: 'dumbbell-hammer-curl', // Hammer Curls
  hang_clean: 'hang-clean', // Hang Clean
  hang_snatch: 'hang-snatch', // Hang Snatch
  incline_dumbbell_curl: 'dumbbell-incline-curl', // Incline Dumbbell Curl
  incline_dumbbell_flyes: 'dumbbell-incline-chest-fly', // Incline Dumbbell Flyes
  incline_dumbbell_flyes_with_a_twist: 'incline-dumbbell-fly-with-twist', // Incline Dumbbell Flyes - With A Twist
  incline_hammer_curls: 'dumbbell-incline-hammer-curl', // Incline Hammer Curls
  incline_push_up_close_grip: 'close-grip-incline-push-up', // Incline Push-Up Close-Grip
  incline_push_up_depth_jump: 'incline-push-up-depth-jump', // Incline Push-Up Depth Jump
  incline_push_up_medium: 'incline-push-up', // Incline Push-Up Medium
  incline_push_up_reverse_grip: 'reverse-grip-incline-push-up', // Incline Push-Up Reverse Grip
  incline_push_up_wide: 'wide-incline-push-up', // Incline Push-Up Wide
  inverted_row: 'inverted-row', // Inverted Row
  jm_press: 'jm-press', // JM Press
  jump_rope: 'jump-rope', // Jump Rope
  kettlebell_seated_press: 'kettlebell-seated-overhead-press', // Kettlebell Seated Press
  kettlebell_thruster: 'kettlebell-thruster', // Kettlebell Thruster
  kettlebell_windmill: 'kettlebell-windmill', // Kettlebell Windmill
  knee_tuck_jump: 'tuck-jump', // Knee Tuck Jump
  landmine_press: 'landmine-press', // Landmine Press
  lateral_raise_with_bands: 'band-lateral-raise', // Lateral Raise - With Bands
  leverage_decline_chest_press: 'decline-machine-chest-press', // Leverage Decline Chest Press
  leverage_incline_chest_press: 'incline-machine-chest-press', // Leverage Incline Chest Press
  lunge_sprint: 'lunge-sprint', // Lunge Sprint
  lying_cambered_barbell_row: 'lying-cambered-barbell-row', // Lying Cambered Barbell Row
  lying_leg_curls: 'lying-leg-curl', // Lying Leg Curls
  lying_one_arm_lateral_raise: 'lying-single-arm-lateral-raise', // Lying One-Arm Lateral Raise
  machine_preacher_curls: 'machine-preacher-curl', // Machine Preacher Curls
  machine_triceps_extension: 'machine-tricep-extension', // Machine Triceps Extension
  mountain_climbers: 'mountain-climber', // Mountain Climbers
  muscle_snatch: 'barbell-muscle-snatch', // Muscle Snatch
  muscle_up: 'muscle-up', // Muscle Up
  one_arm_dumbbell_row: 'dumbbell-single-arm-row', // One-Arm Dumbbell Row
  one_arm_incline_lateral_raise: 'single-arm-incline-lateral-raise', // One-Arm Incline Lateral Raise
  one_arm_kettlebell_military_press_to_the_side: 'single-arm-kettlebell-military-press-to-side', // One-Arm Kettlebell Military Press To The Side
  one_arm_kettlebell_row: 'kettlebell-single-arm-row', // One-Arm Kettlebell Row
  one_arm_lat_pulldown: 'single-arm-lat-pulldown', // One Arm Lat Pulldown
  pallof_press: 'pallof-press', // Pallof Press
  parallel_bar_dip: 'parallel-bar-dips', // Parallel Bar Dip
  plate_pinch: 'plate-pinch', // Plate Pinch
  power_snatch: 'barbell-power-snatch', // Power Snatch
  preacher_hammer_dumbbell_curl: 'dumbbell-hammer-preacher-curl', // Preacher Hammer Dumbbell Curl
  press_sit_up: 'press-sit-up', // Press Sit-Up
  pullups: 'pull-ups', // Pullups
  push_up_wide: 'wide-push-up', // Push-Up Wide
  pushups: 'push-up', // Pushups
  rack_pulls: 'barbell-rack-pull', // Rack Pulls
  reverse_barbell_curl: 'reverse-grip-barbell-curl', // Reverse Barbell Curl
  reverse_cable_curl: 'cable-bar-reverse-grip-curl', // Reverse Cable Curl
  reverse_crunch: 'reverse-crunch', // Reverse Crunch
  reverse_grip_triceps_pushdown: 'reverse-grip-tricep-pushdown', // Reverse Grip Triceps Pushdown
  reverse_hyperextension: 'reverse-hyperextension', // Reverse Hyperextension
  rkc_plank: 'rkc-plank', // RKC Plank
  romanian_deadlift_from_deficit: 'deficit-barbell-romanian-deadlift', // Romanian Deadlift from Deficit
  rope_straight_arm_pulldown: 'straight-arm-lat-pulldown', // Rope Straight-Arm Pulldown
  scapular_pull_up: 'scapular-pull-up', // Scapular Pull-Up
  seated_barbell_military_press: 'seated-barbell-military-press', // Seated Barbell Military Press
  seated_dumbbell_curl: 'seated-dumbbell-curl', // Seated Dumbbell Curl
  seated_dumbbell_press: 'dumbbell-seated-overhead-press', // Seated Dumbbell Press
  seated_side_lateral_raise: 'dumbbell-seated-lateral-raises', // Seated Side Lateral Raise
  shrug: 'dumbbell-shrug', // Dumbbell Shrug
  side_laterals_to_front_raise: 'lateral-raise-to-front-raise', // Side Laterals to Front Raise
  single_arm_cable_crossover: 'single-arm-cable-fly', // Single-Arm Cable Crossover
  single_leg_glute_bridge: 'single-leg-glute-bridge', // Single Leg Glute Bridge
  sit_up: 'sit-up', // Sit-Up
  smith_machine_bent_over_row: 'smith-machine-bent-over-row', // Smith Machine Bent Over Row
  smith_machine_calf_raise: 'smith-machine-calf-raise', // Smith Machine Calf Raise
  smith_machine_close_grip_bench_press: 'smith-machine-close-grip-bench-press', // Smith Machine Close-Grip Bench Press
  smith_machine_decline_press: 'smith-machine-decline-bench-press', // Smith Machine Decline Press
  smith_machine_incline_bench_press: 'smith-machine-incline-bench-press', // Smith Machine Incline Bench Press
  snatch_deadlift: 'snatch-grip-deadlift', // Snatch Deadlift
  snatch_pull: 'snatch-pull', // Snatch Pull
  spider_curl: 'spider-curl', // Spider Curl
  split_jerk: 'split-jerk', // Split Jerk
  squats_with_bands: 'band-squat', // Squats - With Bands
  standing_alternating_dumbbell_press: 'standing-alternating-dumbbell-overhead-press', // Standing Alternating Dumbbell Press
  standing_barbell_press_behind_neck: 'behind-the-neck-press', // Standing Barbell Press Behind Neck
  standing_dumbbell_press: 'standing-dumbbell-overhead-press', // Standing Dumbbell Press
  standing_dumbbell_upright_row: 'dumbbell-upright-row', // Standing Dumbbell Upright Row
  stiff_legged_barbell_deadlift: 'barbell-stiff-leg-deadlifts', // Stiff-Legged Barbell Deadlift
  stiff_legged_dumbbell_deadlift: 'dumbbell-stiff-leg-deadlift', // Stiff-Legged Dumbbell Deadlift
  straight_arm_pulldown: 'straight-arm-lat-pulldown', // Straight-Arm Pulldown
  straight_bar_bench_mid_rows: 'straight-bar-bench-mid-row', // Straight Bar Bench Mid Rows
  sumo_deadlift: 'sumo-deadlift', // Sumo Deadlift
  superman: 'supermans', // Superman
  tate_press: 'tate-press', // Tate Press
  tibialis_raise: 'tibialis-raise', // Tibialis Raise
  trap_bar_deadlift: 'trap-bar-deadlift', // Trap Bar Deadlift
  tricep_dumbbell_kickback: 'dumbbell-tricep-kickback', // Tricep Dumbbell Kickback
  triceps_overhead_extension_with_rope: 'cable-rope-overhead-tricep-extension', // Triceps Overhead Extension with Rope
  two_arm_dumbbell_preacher_curl: 'dumbbell-preacher-curl', // Two-Arm Dumbbell Preacher Curl
  two_arm_kettlebell_military_press: 'two-arm-kettlebell-military-press', // Two-Arm Kettlebell Military Press
  upright_barbell_row: 'barbell-upright-row', // Upright Barbell Row
  upright_cable_row: 'cable-upright-row', // Upright Cable Row
  weighted_pull_ups: 'weighted-pull-ups', // Weighted Pull Ups
  'wger:1020': 'pistol-squat', // Pistol squats right
  'wger:1028': 'quadruped-thoracic-rotation', // Quadruped thoracic rotation left
  'wger:1029': 'quadruped-thoracic-rotation', // Quadruped thoracic rotation right
  'wger:1100': 'wall-ball', // Wall balls
  'wger:1116': 'dumbbell-farmer-carry', // Dumbbell farmer's carry
  'wger:1198': 'inverted-row', // Inverted Rows
  'wger:1200': 'tibialis-raise', // Tibialis raises
  'wger:1205': 'dumbbell-wrist-curl', // Wrist curl, dumbbells
  'wger:1262': 'suspension-single-arm-biceps-curl', // Trx Single Arm Bicep Curl
  'wger:1283': 'chest-supported-dumbbell-row', // Incline Chest-Supported Dumbbell Row
  'wger:1289': 'seated-dumbbell-curl', // Seated Dumbbell Curls
  'wger:1290': 'reverse-grip-barbell-curl', // Reverse Grip Barbell Curls
  'wger:1302': 'jm-press', // JM Press
  'wger:1307': 'front-plank-on-elbows', // Front Plank
  'wger:1312': 'bodyweight-squat', // Bodyweight Squat HD
  'wger:1314': 'jumping-jack', // Jumping Jack HD
  'wger:132': 'burpee', // Burpees
  'wger:1360': 'double-kettlebell-clean-and-press', // Double Kettlebell Clean and Press
  'wger:1373': 'box-jump', // box jumps
  'wger:142': 'cable-external-rotation', // Cable External Rotation
  'wger:1446': 'barbell-clean-and-jerk', // Clean and Jerk OL
  'wger:1502': 'cross-body-hammer-curl', // DB Cross Body Hammer Curls
  'wger:1524': 'battle-ropes', // Battle Ropes
  'wger:1531': 'cable-bar-curl', // Cable Curls
  'wger:1556': 'devil-press', // Devil’s Press
  'wger:1640': 'dumbbell-front-squat', // Dumbbell Front Squat
  'wger:1650': 'dumbbell-side-bend', // Dumbbell Side Bend
  'wger:1659': 'single-arm-lat-pulldown', // Lat Pulldown - Cross Body Single Arm
  'wger:1670': 'leg-swings-front-to-back', // Leg Swings (Front–Back)
  'wger:1684': 'dumbbell-thruster', // Dumbbell Thruster
  'wger:1699': 'underhand-barbell-row', // Barbell Row (Underhand)
  'wger:172': 'machine-crunch', // Crunches on Machine
  'wger:1723': 'glute-kickback-machine', // Glute Kickback (Machine)
  'wger:1726': 'straight-arm-lat-pulldown', // Straight-Arm Pulldown (Cable)
  'wger:1731': 'cable-front-raise', // Front Raise (Cable)
  'wger:1741': 'l-sit-pull-up', // L-Sit Pull-ups
  'wger:1744': 'machine-lateral-raise', // Machine Side Lateral Raises
  'wger:1748': 'machine-hip-abduction', // Machine Hip Abduction
  'wger:1751': 'cable-pull-through', // Cable pull through
  'wger:1771': 'cable-wrist-curl', // Wrist curl, cable
  'wger:1776': 'dumbbell-suitcase-carry', // Suitcase Carry
  'wger:1801': 'barbell-squat', // Barbell Full Squat
  'wger:1808': 'parallel-bar-support-hold', // Parallel Bar Hold
  'wger:1809': 'reverse-hyperextension', // Reverse Hyperextension
  'wger:1822': 'open-book-rotation', // Open Book
  'wger:1824': 'tate-press', // Dumbell Tate Press
  'wger:1842': 'banded-clamshell', // Banded Clamshell
  'wger:1862': 'hip-circles', // Hip Circles
  'wger:1881': 'dumbbell-wrist-extension', // DB Wrist Extension
  'wger:1893': 'barbell-overhead-press', // Overhead Barbell Press
  'wger:1901': 'barbell-clean-and-press', // Clean and Press
  'wger:238': 'dumbbell-chest-fly', // Fly With Dumbbells
  'wger:245': 'dumbbell-skullcrusher', // Skullcrusher Dumbbells
  'wger:254': 'plate-front-raise', // Front Raises with Plates
  'wger:257': 'front-squat', // Front Squats
  'wger:2613': '90-90-hip-switches', // 90/90 Hip Switches
  'wger:2633': 'machine-preacher-curl', // Preacher Curl Machine
  'wger:2665': 'banded-monster-walk', // Banded Monster Walk
  'wger:2674': 'captains-chair-knee-raise', // Captain's Chair Knee Raise
  'wger:2689': 'v-up', // V-Up
  'wger:2707': 'hanging-leg-raise', // Hanging Leg Raises (Custom)
  'wger:2713': 'wide-grip-lat-pulldown', // Wide-grip Pulldown (Custom)
  'wger:2720': 'machine-seated-cable-row', // Seated Row (Machine) (Custom)
  'wger:2740': 'wrist-roller', // Wrist Roller
  'wger:2755': 'seated-dumbbell-curl', // Seated Dumbbell Biceps Curl (Custom)
  'wger:2771': 'broad-jump', // Standing Broad Jump
  'wger:2779': 'frog-pump', // Bodyweight Frog Pumps
  'wger:283': 'hanging-leg-raise', // Hanging Leg Raises
  'wger:297': 'hollow-body-hold', // Hollow Hold
  'wger:308': 'dumbbell-incline-chest-fly', // Incline Dumbbell Fly
  'wger:320': 'jumping-jack', // Jumping Jacks
  'wger:331': 'kettlebell-swing', // Kettlebell Swings
  'wger:351': 'lateral-raise-to-front-raise', // Lateral-to-Front Raises
  'wger:377': 'lying-straight-leg-raise', // Leg Raises, Lying
  'wger:423': 'muscle-up', // Muscle up
  'wger:43': 'barbell-hack-squat', // Barbell Hack Squats
  'wger:530': 'treadmill-run', // Run - Treadmill
  'wger:538': 'barbell-incline-bench-press', // Incline Bench Press - Barbell
  'wger:571': 'barbell-shrug', // Shrugs, Barbells
  'wger:572': 'dumbbell-shrug', // Shrugs, Dumbbells
  'wger:614': 'jump-squats', // Squat Jumps
  'wger:616': 'squat-thrusts', // Squat Thrust
  'wger:636': 'supermans', // Superman
  'wger:655': 'dumbbell-tricep-kickback', // Tricep Dumbbell Kickback
  'wger:693': 'ez-bar-upright-row', // Upright Row, SZ-bar
  'wger:694': 'dumbbell-upright-row', // Upright Row w/ Dumbbells
  'wger:723': 'wide-grip-lat-pulldown', // Wide-grip Pulldown
  'wger:81': 'dumbbell-single-arm-row', // Bent Over Dumbbell Rows (Single Arm)
  'wger:822': 'cable-crossover-rear-delt-fly', // Cable Rear Delt Fly
  'wger:910': 'nordic-hamstring-curl', // Nordic Curl
  'wger:912': 'cable-bar-curl', // Straight Bar Cable Curls
  'wger:918': 'dumbbell-seated-lateral-raises', // Seated Dumbbell Side Lateral
  'wger:962': 'elliptical', // Elliptical
  'wger:978': 'hanging-knee-raises', // Knee Raises
  'wger:983': 'high-knees-running', // High knees
  'wger:996': 'mountain-climber', // Mountain climbers
  wide_grip_barbell_bench_press: 'wide-grip-barbell-bench-press', // Wide-Grip Barbell Bench Press
  wide_grip_lat_pulldown: 'wide-grip-lat-pulldown', // Wide-Grip Lat Pulldown
  wide_grip_standing_barbell_curl: 'wide-grip-barbell-curl', // Wide-Grip Standing Barbell Curl
  world_s_greatest_stretch: 'worlds-greatest-stretch', // World's Greatest Stretch
  wrist_roller: 'wrist-roller', // Wrist Roller
  zercher_squats: 'zercher-squat', // Zercher Squats
  zottman_curl: 'zottman-curl', // Zottman Curl

  // Second matching pass against the unused clips.
  'wger:591': 'sit-up', // Sit-ups
  'wger:2624': 'leaning-cable-lateral-raise', // Lean-Away Cable Lateral Raise
  'wger:256': 'dumbbell-front-raise', // Front Raises
  'wger:1830': 'barbell-reverse-lunge', // Barbell Step Back Lunge
  'wger:1605': 'copenhagen-plank', // Copenhagen Adduction Exercise
  'wger:152': 'chin-ups', // Chin Up
  'wger:1112': 'decline-push-up', // Push-Ups | Decline
  'wger:1111': 'incline-push-up', // Push-Ups | Incline
  'wger:2675': 'captains-chair-knee-raise', // Captain's Chair Oblique Knee Raise
  'wger:1378': 'cable-low-single-arm-lateral-raise', // Cable Lateral Raises (Single Arm)
  'wger:2723': 'incline-machine-chest-press', // Machine Incline Chest Press (Custom)
  'wger:1736': 'single-leg-dumbbell-romanian-deadlift', // Single-Leg Deadlift with Dumbbell
  'wger:1621': 'cable-seated-single-arm-row', // Unilateral Cable row
  'wger:1513': 'cable-rope-overhead-tricep-extension', // Overhead Cable Tricep Extension
  close_grip_push_up_off_of_a_dumbbell: 'dumbbell-close-grip-push-up', // Close-Grip Push-Up off of a Dumbbell
  'wger:989': 'bulgarian-split-squat', // Bulgarian split squats right
  'wger:988': 'bulgarian-split-squat', // Bulgarian split squats left
  'wger:919': 'landmine-t-bar-rows', // T-Bar row
  'wger:675': 'dumbbell-turkish-get-up', // Turkish Get-Up
  'wger:379': 'machine-chest-press', // Leverage Machine Chest Press
  'wger:310': 'dumbbell-incline-row-elbows-in', // Incline Dumbbell Row
  'wger:2778': 'kettlebell-calf-raise', // Kettlebell Standing Calf Raise
  'wger:2719': 'underhand-barbell-row', // Barbell Row (Underhand) (Custom)
  'wger:1729': 'cable-external-rotation', // Shoulder External Rotation (Cable)
  'wger:1725': 'machine-seated-cable-row', // Seated Row (Machine)
  'wger:1620': 'seated-calf-raise', // Seated Dumbbell Calf Raise
  'wger:1567': 'dumbbell-hammer-curl', // Alternating dumbbell hammer curl
  'wger:1143': 'machine-back-extension', // Seated Back Extension Machine
  turkish_get_up: 'kettlebell-turkish-get-up', // Turkish Get-Up
  standing_calf_raises: 'standing-calf-raise-machine', // Standing Calf Raises
  standing_cable_chest_press: 'cable-chest-press', // Standing Cable Chest Press
  flexor_incline_dumbbell_curls: 'dumbbell-incline-curl', // Flexor Incline Dumbbell Curls
  dumbbell_incline_row: 'dumbbell-incline-row-elbows-in', // Dumbbell Incline Row
  double_kettlebell_push_press: 'kettlebell-push-press', // Double Kettlebell Push Press
  donkey_calf_raises: 'bodyweight-donkey-calf-raise', // Donkey Calf Raises
  alternate_incline_dumbbell_curl: 'dumbbell-incline-curl', // Alternate Incline Dumbbell Curl
  'wger:999': 'bodyweight-reverse-lunge', // Reverse lunges
  'wger:993': 'jump-rope', // Jump rope: basic jumps
  'wger:925': 'smith-machine-incline-bench-press', // Smith Machine Slight Incline Press
  'wger:914': 'cable-bar-reverse-grip-curl', // Reverse EZ Bar Cable Curls
  'wger:687': 'barbell-overhead-press', // Overhead Press
  'wger:661': 'machine-tricep-extension', // Triceps on Machine
  'wger:580': 'elbow-side-plank', // Side Plank
  side_plank: 'elbow-side-plank', // Side Plank
  'wger:577': 'dumbbell-side-bend', // Side Dumbbell Trunk Flexion
  'wger:1188': 'dumbbell-side-bend', // Side bend
  'wger:477': 'machine-assisted-pull-up', // Pull Ups on Machine
  'wger:465': 'ez-bar-preacher-curl', // Preacher Curls
  preacher_curl: 'ez-bar-preacher-curl', // Preacher Curl
  'wger:237': 'cable-pec-fly', // Fly With Cable
  'wger:1929': 'band-assisted-pull-up', // Assisted Pull-Up
  'wger:1527': 'pendulum-squat-v-squat', // Pendulum Squat
  'wger:1430': 'plate-pinch', // Plate Pinch Hold
  'wger:1409': 'bench-dragon-flag', // Dragon-flag
  'wger:1384': 'machine-lat-pullover', // Pullover Machine
  'wger:1348': 'back-extension', // Lower Back Extensions
  hyperextensions_back_extensions: 'back-extension', // Hyperextensions (Back Extensions)
  'wger:1084': 'floor-press', // Dumbbell Floor Press
  dumbbell_floor_press: 'floor-press', // Dumbbell Floor Press
  'wger:1012': 'dumbbell-curl', // Alternating bicep curls
  pull_through: 'cable-pull-through', // Pull Through
  leg_raise: 'hanging-leg-raise', // Leg Raise
  standing_bradford_press: 'bradford-press', // Standing Bradford Press
  front_box_jump: 'box-jump', // Front Box Jump
  freehand_jump_squat: 'jump-squats', // Freehand Jump Squat
  monster_walk: 'banded-monster-walk', // Monster Walk
  box_squat: 'barbell-box-squats', // Box Squat
  bodyweight_walking_lunge: 'walking-lunge', // Bodyweight Walking Lunge
  'wger:917': 'cable-front-raise', // Straight Bar Cable Front Raise
  'wger:1745': 'cable-front-raise', // Cable Front Raise with a small bar
  'wger:493': 'reverse-grip-barbell-curl', // Reverse Bar Curl
  'wger:495': 'reverse-grip-barbell-curl', // Reverse Curl
  'wger:1831': 'decline-machine-chest-press', // Hammerstrength Decline Chest Press
  'wger:239': 'dumbbell-decline-chest-fly', // Fly With Dumbbells, Decline Bench
  'wger:1136': 'neutral-grip-lat-pulldown', // Neutral-grip chest pulldown
  t_bar_row_with_handle: 'landmine-t-bar-rows', // T-Bar Row with Handle
  one_arm_kettlebell_floor_press: 'kettlebell-floor-press', // One-Arm Kettlebell Floor Press
  one_arm_dumbbell_preacher_curl: 'dumbbell-single-arm-incline-bench-preacher-curl', // One Arm Dumbbell Preacher Curl
  band_good_morning_pull_through: 'band-good-morning', // Band Good Morning (Pull Through)
  'wger:9': 'kettlebell-swing', // 2 Handed Kettlebell Swing
  'wger:981': 'bodyweight-step-up', // Step-ups
  'wger:975': 'kettlebell-curl', // one-handed kettlebell curls
  'wger:974': 'kettlebell-curl', // Curl with kettlebell two hands
  'wger:95': 'cable-bar-curl', // Biceps Curl With Cable
  'wger:650': 'barbell-thruster', // Thruster
  'wger:599': 'barbell-snatch', // Snatch
  snatch: 'barbell-snatch', // Snatch
  'wger:2701': 'dumbbell-curl', // Biceps Curls With Dumbbell (Custom)
  'wger:2480': 'freestyle-swim', // Easy Continuous Swim (Freestyle)
  'wger:246': 'ez-bar-skullcrusher', // Skullcrusher SZ-bar
  'wger:1947': 'single-arm-dumbbell-snatch', // dumbbell snatch
  'wger:1900': 'cable-rope-pushdown', // Tricep Rope Pushdowns
  'wger:161': 'dumbbell-pullover', // Cross-Bench Dumbbell Pullovers
  straight_arm_dumbbell_pullover: 'dumbbell-pullover', // Straight-Arm Dumbbell Pullover
  'wger:12': 'machine-hip-adduction', // Seated Hip Adduction
  'wger:1093': 'steady-state-rowing-machine', // Rowing Machine
  leverage_chest_press: 'machine-chest-press', // Leverage Chest Press
  jefferson_curl: 'barbell-spinal-jefferson-curl', // Jefferson Curl
  elliptical_trainer: 'elliptical', // Elliptical Trainer
  step_up_with_knee_raise: 'step-up-with-knee-drive', // Step-up with Knee Raise
  dumbbell_alternate_bicep_curl: 'dumbbell-curl', // Dumbbell Alternate Bicep Curl
  alternate_hammer_curl: 'alternating-hammer-curl', // Alternate Hammer Curl
  arm_circles: 'arm-circles-front-back', // Arm Circles
  'wger:2645': 'bodyweight-squat-to-stand', // Squat -> Stand Coordination
  'wger:2766': 'suspension-face-pull', // TRX/Rings Face Pull
  'wger:2765': 'suspension-y-raise', // TRX/Rings Y Raise
  'wger:979': 'hanging-leg-raise', // Leg raises pull up bar
  'wger:1865': 'banded-ankle-dorsiflexion-mobilization', // Banded Ankle Mobility
  'wger:222': 'cable-rope-face-pulls', // Facepull
  'wger:1473': 'cable-crossover-rear-delt-fly', // Reverse Cable Flye
  'wger:1270': 'cable-low-to-high-fly', // Low Pulley Cable Fly
  'wger:1904': 'machine-pec-fly', // Pec Deck
  'wger:926': 'machine-pec-fly', // Machine chest fly
  'wger:1775': 'reverse-pec-deck', // Pec deck rear delt fly
  reverse_machine_flyes: 'reverse-pec-deck', // Reverse Machine Flyes
  front_barbell_squat: 'front-squat', // Front Barbell Squat
  front_squat_clean_grip: 'front-squat', // Front Squat (Clean Grip)
  russian_twist: 'bodyweight-russian-twist', // Russian Twist
  'wger:1193': 'dumbbell-russian-twist', // Russian Twist
  hack_squat: 'machine-hack-squat', // Hack Squat
  dumbbell_lunges: 'dumbbell-alternating-forward-lunge', // Dumbbell Lunges
  barbell_lunge: 'alternating-barbell-forward-lunges', // Barbell Lunge
  'wger:46': 'alternating-barbell-forward-lunges', // Barbell Lunges Standing
  'wger:543': 'selectorized-overhead-press-machine', // Shoulder Press, on Machine
  machine_shoulder_military_press: 'selectorized-overhead-press-machine', // Machine Shoulder (Military) Press
  dumbbell_one_arm_shoulder_press: 'single-arm-dumbbell-overhead-press', // Dumbbell One-Arm Shoulder Press
  'wger:1968': 'single-arm-dumbbell-overhead-press', // Single-arm dumbbell shoulder press
  'wger:1374': 'selectorized-torso-rotation-machine', // Rotary Torso Machine
  leverage_high_row: 'hammer-strength-high-row', // Leverage High Row
  'wger:380': 'hammer-strength-iso-lateral-row', // Leverage Machine Iso Row
  'wger:2773': 'backpack-row', // Single-Arm Backpack Row
};

/** The parts of a library record or a plan exercise that identify its movement. */
export interface Exercise3DRef {
  id: string;
  name?: string;
  slug?: string;
  canonicalId?: string;
}

function lookup(key: string): string | null {
  return Object.prototype.hasOwnProperty.call(EXERCISE_3D_MOTION_MAP, key)
    ? EXERCISE_3D_MOTION_MAP[key]
    : null;
}

/** Resolves by exercise `id`, then movement family, then slug or slugified name. */
export function resolveExercise3DMotionId(
  exercise: Exercise3DRef | null | undefined
): string | null {
  if (!exercise) return null;
  return (
    lookup(exercise.id) ??
    lookup(movementId(exercise)) ??
    lookup(exercise.slug ?? slugify(exercise.name ?? ''))
  );
}
