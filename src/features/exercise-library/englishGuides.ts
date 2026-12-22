import { crossCheckedEnglishGuides } from './crossCheckedEnglishGuides';
import { illustratedEnglishGuides } from './illustratedEnglishGuides';
import { matchedEnglishGuides } from './matchedEnglishGuides';
import { mediumEnglishGuides } from './mediumEnglishGuides';
import { movementEnglishGuides } from './movementEnglishGuides';
import { relatedEnglishGuides } from './relatedEnglishGuides';
import { reviewedEnglishGuides } from './reviewedEnglishGuides';
import { shortEnglishGuides } from './shortEnglishGuides';
import { shortEnglishGuidesFrom1661 } from './shortEnglishGuidesFrom1661';

// Reviewed against the pinned catalog. See EXERCISE_GUIDANCE.md for sources and holds.
export const englishGuides: Readonly<Partial<Record<string, readonly [string, string, string]>>> = {
  ...crossCheckedEnglishGuides,
  ...illustratedEnglishGuides,
  ...matchedEnglishGuides,
  ...mediumEnglishGuides,
  ...movementEnglishGuides,
  ...relatedEnglishGuides,
  ...reviewedEnglishGuides,
  ...shortEnglishGuides,
  ...shortEnglishGuidesFrom1661,
  'wger:56': [
    'Lie on your back with your knees bent.',
    'Gently firm your abdomen, sides and lower back.',
    'Breathe normally for 10–20 seconds. Keep the natural curve of your back.',
  ],
  'wger:71': [
    'Sit with one shin against the leg extension pad.',
    'Straighten that knee and pause at the top.',
    'Lower slowly. Finish this side before switching legs.',
  ],
  'wger:139': [
    'Face the machine with your chest against the pad and handles at shoulder height.',
    'Sweep your arms apart and draw your shoulder blades together.',
    'Slowly bring the handles back in front of you.',
  ],
  'wger:165': [
    'Rest your back on a stability ball with your feet planted.',
    'Curl your shoulders toward your hips without shifting the ball.',
    'Pause, then slowly lower your shoulders.',
  ],
  'wger:205': [
    'Stand tall with a dumbbell at each side.',
    'Step forward and bend both knees, keeping your torso upright.',
    'Push through your front heel to step back. Alternate legs.',
  ],
  'wger:208': [
    'Sit at the preacher bench with your upper arms resting on the pad.',
    'Curl the dumbbells toward your shoulders without lifting your upper arms.',
    'Lower the weights slowly, keeping contact with the pad.',
  ],
  'wger:346': [
    'Stand facing the anchored bar and hold the free end near one shoulder.',
    'Brace your torso and press up and away without crossing your midline.',
    'Guide the bar back to your shoulder.',
  ],
  'wger:366': [
    'Sit against the backrest with the roller behind your lower legs.',
    'Bend your knees to pull the roller under the seat. Pause for a second.',
    'Let your legs straighten slowly.',
  ],
  'wger:367': [
    'Stand with the roller just below the calf of your working leg.',
    'Curl your heel back until your knee bends about 90 degrees.',
    'Lower slowly, then repeat on the other side.',
  ],
  'wger:375': [
    'Set your shoulders against the hack squat pads and plant both feet on the platform.',
    'Bend your knees to about a right angle as you lower the sled.',
    'Press back up without locking your knees.',
  ],
  'wger:477': [
    'Set the assistance and take a shoulder-width grip on the bar.',
    'Start with straight arms and pull until your chin clears the bar.',
    'Lower yourself slowly to the starting position.',
  ],
  'wger:539': [
    'Lie on an incline bench under the Smith bar, aligned with your upper chest.',
    'Unhook the bar and lower it gently to your chest.',
    'Press the bar back up and secure it when you finish.',
  ],
  'wger:543': [
    'Sit at the press machine with your hands at shoulder level.',
    'Press upward until your arms extend.',
    'Lower slowly to shoulder height.',
  ],
  'wger:575': [
    'Stand tall holding the Smith bar with straight arms.',
    'Lift your shoulders toward your ears without bending your elbows.',
    'Hold for a second or two, then lower slowly.',
  ],
  'wger:687': [
    'Stand with the bar at your upper chest, hands just wider than your shoulders.',
    'Brace your core and squeeze your glutes as you press overhead.',
    'Lower the bar under control to your upper chest.',
  ],
  'wger:702': [
    'Balance on one foot with support for stability.',
    'Raise your heel to rise onto the ball of your foot.',
    'Hold for three seconds, then lower just short of the floor. Switch sides.',
  ],
  'wger:802': [
    'Stand tall with the bar across your upper back and brace your core.',
    'Step forward and bend both knees into a lunge.',
    'Drive up through your front foot and step into the next lunge with the other leg.',
  ],
  'wger:803': [
    'Face a high pulley with a single handle in one hand.',
    'Keep your elbow against your side and press the handle down until your arm straightens.',
    'Pause, then slowly bend your elbow to return.',
  ],
  'wger:84': [
    'Take a slightly wider than shoulder-width underhand grip on the bar. Hinge forward with your chest lifted.',
    'Pull the bar toward your navel, keeping your elbows close.',
    'Lower slowly without swinging your torso.',
  ],
  'wger:152': [
    'Hang from the bar with palms toward you.',
    'Brace your core and pull your chin above the bar.',
    'Lower under control until your arms straighten.',
  ],
  'wger:194': [
    'Support yourself on parallel bars with straight arms.',
    'Bend your elbows and lower your body slowly through a comfortable range.',
    'Press down into the bars to straighten your arms.',
  ],
  'wger:239': [
    'Lie on a decline bench with dumbbells above your chest, elbows slightly bent.',
    'Open your arms in a wide arc without changing the bend in your elbows.',
    'Bring the weights back together above your chest.',
  ],
  'wger:256': [
    'Stand with feet shoulder-width apart and weights by your sides.',
    'Raise the weights in front of you to eye level with elbows slightly bent.',
    'Lower slowly. Use less weight if you need to swing your body.',
  ],
  'wger:348': [
    'Stand with soft knees, leaning forward slightly with weights at your sides.',
    'Sweep your arms out to shoulder height with a slight bend in your elbows.',
    'Lower the weights slowly along the same arc.',
  ],
  'wger:369': [
    'Sit on the leg extension machine with the roller against your shins.',
    'Straighten both knees to raise the roller.',
    'Bend your knees slowly to lower it.',
  ],
  'wger:570': [
    'Stand upright with your hands about shoulder-width apart.',
    'Lift your shoulders toward your ears, keeping your arms straight.',
    'Lower your shoulders without moving your torso.',
  ],
  'wger:616': [
    'Squat and place your hands on the floor.',
    'Jump both feet back into a plank, then bring them back under you.',
    'Stand up to finish the repetition.',
  ],
  'wger:718': [
    'Lean your back against a wall and walk your feet forward.',
    'Slide down until your thighs are level and your knees are bent about 90 degrees.',
    'Cross your arms over your chest and hold for 30 seconds.',
  ],
  'wger:957': [
    'Start on hands and knees and brace your abdomen.',
    'Reach one arm forward and the opposite leg back. Hold for eight seconds.',
    'Lower both slowly and switch sides.',
  ],
  'wger:1080': [
    'Start with your hands and feet planted and hips high.',
    'Bend your elbows and sweep your chest low and forward.',
    'Straighten your arms to lift your chest, then raise your hips to reset.',
  ],
  'wger:1112': [
    'Place your feet on a stable, low platform and your hands on the floor.',
    'Keep your body straight as you bend your elbows and lower your chest.',
    'Press back up. Use a lower platform if you lose control.',
  ],
  'wger:1113': [
    'Grip stable parallettes and extend your legs into a plank.',
    'Bend your elbows and lower your chest between the handles only as far as comfortable.',
    'Push down through both handles to straighten your arms.',
  ],
  'wger:1131': [
    'Face the machine with an ankle strap attached to the low pulley.',
    'Keep your back straight and move the strapped leg behind you without bending your knee.',
    'Return slowly, keeping your torso upright.',
  ],
  'wger:1207': [
    'Start in a high plank. Draw your right knee toward your chest.',
    'Lift the bent leg behind you and turn your hips to reach your right foot across your left leg.',
    'Keep your shoulders facing down. Reverse the turn and repeat on the left.',
  ],
  'wger:1261': [
    'Face the straps with palms facing each other. Lean back with feet planted and body straight.',
    'Keep your elbows wide at chest height and curl your hands toward your chest to pull yourself forward.',
    'Slowly straighten your arms to lean back again.',
  ],
  'wger:1303': [
    'Rest your chest on the end of the bench with your back nearly horizontal.',
    'Let the weights hang, then draw your elbows back.',
    'Lower the weights slowly while keeping your chest supported.',
  ],
  'wger:1307': [
    'Rest on your forearms and toes with your elbows under your shoulders.',
    'Tighten your thighs, glutes and abdomen to keep your body straight.',
    'Hold steady without letting your hips drop.',
  ],
  'wger:1377': [
    'Stand tall with both feet planted.',
    'Turn your torso to one side while keeping your hips still.',
    'Return to center and turn to the other side.',
  ],
  'wger:1449': [
    'Choose a manageable speed and use the handrails for balance as needed.',
    'Step up one stair at a time with your torso upright.',
    'Adjust the pace so you can maintain a steady rhythm.',
  ],
  'wger:1474': [
    'Lie on your back with straight legs low to one side.',
    'Lift your legs and curl your hips up. Lower halfway toward the center.',
    'Lift again, then lower to the opposite side. Reverse the path.',
  ],
  'wger:1476': [
    'Lie on your back with knees bent, feet flat and arms crossed over your chest.',
    'Sit up as you open your arms into a goalpost shape.',
    'Lower slowly and fold your arms back across your chest.',
  ],
  'wger:1477': [
    'Sit with your hands behind you for support and legs extended.',
    'Draw your knees in toward one side of your chest.',
    'Extend your legs again, then tuck toward the opposite side.',
  ],
  'wger:1511': [
    'Hold the cable handles with elbows slightly bent and palms angled down.',
    'Curl one handle toward the middle of your upper chest, thumb leading.',
    'Lower with control and alternate arms.',
  ],
  'wger:1512': [
    'Hold both dumbbells at chest height, angled slightly toward each other.',
    'Keep one still as you slowly lower the other until your arm is nearly straight.',
    'Curl it back to chest height, then switch arms.',
  ],
  'wger:1593': [
    'Set the Smith bar across your upper back and stagger your feet.',
    'Bend both knees, lowering until your front thigh is level.',
    'Push back up with your feet in place. Switch sides after the set.',
  ],
  'wger:1702': [
    'Sit at the pulldown machine and take a wide grip on the bar.',
    'Draw your elbows down to bring the bar toward your upper chest.',
    'Let the bar rise under control until your arms extend.',
  ],
  'wger:1704': [
    'Support yourself on the bars with straight arms.',
    'Press down into the bars and draw your knees toward your chest.',
    'Keep your feet off the floor for the hold, then lower gently.',
  ],
  'wger:1735': [
    'Angle your hips to one side on the leg press and place one foot high on the platform.',
    'Keep your lower back against the pad and press through your heel without locking your knee.',
    'Bend the working leg slowly to return, then repeat on the other side.',
  ],
  'wger:1747': [
    'Rest the Smith bar across your upper back. Set your feet shoulder-width apart just forward of the bar.',
    'Release the hooks and bend your hips and knees until your thighs are level.',
    'Pause and press through your heels to stand. Rehook the bar when finished.',
  ],
  'wger:1751': [
    'Face away from a low pulley. Hold the rope between your legs and step forward to take up slack.',
    'With knees soft and back flat, push your hips back as the rope travels between your legs.',
    'Drive your hips forward to stand tall.',
  ],
  'wger:1947': [
    'Start light. Grip the dumbbell between your feet with your chest up and back flat.',
    'Drive through your legs and hips, keeping the weight close and your elbow high.',
    'Dip under the weight and catch it overhead in a half squat with wrist, elbow and shoulder aligned.',
  ],
};
