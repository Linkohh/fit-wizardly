// Named examples and supported progressions for the 46 entries in EXERCISE_GUIDANCE.md.
// Match both fields so a renamed or reassigned catalog entry cannot inherit a different movement.
interface VariationGuide {
  name: string;
  steps: readonly [string, string, string];
}

export const variationGuides: Readonly<Partial<Record<string, VariationGuide>>> = {
  'wger:182': {
    name: 'Deadhang',
    steps: [
      'Use a sturdy foot support beneath the hangboard. Choose a comfortable edge and take an open-handed grip with both hands.',
      'Keep your arms long and shoulders away from your ears. Gradually transfer some weight from your feet to your hands.',
      'Press back into the support to unload your fingers before releasing the edge.',
    ],
  },
  'wger:258': {
    name: 'Front pull wide',
    steps: [
      'For a wide front pulldown, sit at a cable station with your thighs secured. Grip the bar overhand, wider than your shoulders.',
      'Keep your chest lifted and draw your elbows down to bring the bar in front of you toward your upper chest.',
      'Let the bar rise slowly until your arms are extended again.',
    ],
  },
  'wger:259': {
    name: 'Front Pull narrow',
    steps: [
      'For a narrow front pulldown, sit at a cable station with your thighs secured. Take an overhand grip just inside shoulder width.',
      'Keep your elbows close to your sides as you pull the bar toward the top of your chest.',
      'Return the bar overhead slowly without rocking your torso.',
    ],
  },
  'wger:282': {
    name: 'Handstand Pushup',
    steps: [
      'For the wall-supported version, first practice the exit with a spotter. Start in a steady handstand facing away from the wall, heels resting against it.',
      'Bend your elbows and lower slowly toward a padded target just ahead of your hands. Keep your weight on your hands.',
      'Press the floor away until your arms straighten. Come down one leg at a time with your spotter.',
    ],
  },
  'wger:516': {
    name: 'Front Wood Chop',
    steps: [
      'For a vertical chop, stand with feet apart and hold a light ball in both hands. Raise it overhead without arching your back.',
      'Bend your hips and knees as you guide the ball down in front of you toward the space between your knees.',
      'Keep hold of the ball and stand back up, reversing the same path.',
    ],
  },
  'wger:545': {
    name: 'Scissors',
    steps: [
      'For vertical scissors, lie on your back with your arms by your sides. Raise both legs with your knees slightly bent.',
      'Lift one leg toward the ceiling as you lower the other only as far as you can keep your lower back steady.',
      'Switch legs smoothly, breathing throughout. Bend your knees to bring your feet down when finished.',
    ],
  },
  'wger:556': {
    name: 'Side Bends on Machine',
    steps: [
      'On a side-bend machine, adjust the side pad against your torso and secure your hips as shown on the machine.',
      'Keep your chest facing forward. Bend sideways into the pad through a comfortable range.',
      'Return upright slowly. Reset the pad for the other side.',
    ],
  },
  'wger:688': {
    name: 'Upper External Oblique',
    steps: [
      'For a hanging oblique knee raise, grip a pull-up bar with both hands and settle into a steady hang.',
      'Bend both knees and bring them together toward one side of your rib cage.',
      'Lower slowly until still. Repeat toward the opposite side without swinging.',
    ],
  },
  'wger:711': {
    name: 'Wall Handstand',
    steps: [
      'With a spotter, start in a high plank with your feet at the base of a clear wall.',
      'Walk your feet up the wall and your hands toward it. Stop where you can hold your body straight with your chest facing the wall.',
      'Walk your hands away as you step your feet down. Return to the plank before lowering your knees.',
    ],
  },
  'wger:804': {
    name: 'Sloper hanging',
    steps: [
      'Stand on a stable support under the hangboard. Rest both open hands over the rounded slopers.',
      'Keep your shoulders engaged and gradually bend your knees to load your hands. Keep some weight on your feet and hold still.',
      'Stand back up before your grip slips. Release both hands once your feet support you.',
    ],
  },
  'wger:820': {
    name: 'Fingerboard 20 mm edge',
    steps: [
      'Warm up your hands first. With feet supported, take the 20 mm edge in both hands using an open grip.',
      'Keep your shoulders active. Ease some weight onto your fingers for up to 10 seconds, keeping your feet available for support.',
      'Stand up to unload the edge before letting go. Stop early if your grip changes or your fingers hurt.',
    ],
  },
  'wger:821': {
    name: 'Pullup on fingerboard',
    steps: [
      'Choose the hangboard’s large, secure jug holds for pull-ups. Leave small finger edges for separate grip work.',
      'From a steady hang, draw your elbows down and lift your chin above your hands without kicking.',
      'Lower smoothly to straight arms and step onto a stable support before releasing your grip.',
    ],
  },
  'wger:1022': {
    name: 'Single Arm Plank to Row',
    steps: [
      'Place a kettlebell beside one foot. Hinge forward, row the bell toward your ribs with one hand and set it down.',
      'Plant both palms on clear floor beside the bell. Step back to a high plank, then walk your feet back in.',
      'Reset your hinge and row the bell again. Set it down before switching sides.',
    ],
  },
  'wger:1099': {
    name: 'Dynamic side hold',
    steps: [
      'Use a coach-checked band looped securely through a light kettlebell handle. Hold the loop at one side and lift the bell clear of the floor.',
      'Keep your torso upright and let the bell settle. Lift one foot briefly, put it down, then transfer your balance to the other foot.',
      'Return both feet to the floor. Set the bell down before changing hands.',
    ],
  },
  'wger:1216': {
    name: 'Recruitment Pulls',
    steps: [
      'Have a climbing coach select the edge and effort. Stand directly beneath the board with both feet planted and grip the edge with one hand.',
      'Keep a slight bend in your elbow. Build tension gradually without lifting your feet or jerking on the hold.',
      'Ease off completely before releasing your fingers. Reset your stance and repeat with the other arm.',
    ],
  },
  'wger:1246': {
    name: 'TRX roll out',
    steps: [
      'Face away from the TRX anchor. Hold the handles in front of your chest with straight, parallel arms and the straps taut.',
      'Brace your abdomen and glutes. Lean forward from your ankles as your hands travel forward and up together.',
      'Stop before your lower back arches. Draw both hands back to chest height to bring your body upright.',
    ],
  },
  'wger:1263': {
    name: 'Back bridge',
    steps: [
      'For a full bridge, work with a spotter on a firm mat. Lie on your back with knees bent, feet flat and palms beside your ears, fingers toward your feet.',
      'Press through both feet and palms to lift your hips and chest. Keep weight off your head and neck. Stop if you cannot clear the mat comfortably.',
      'Bend your elbows and knees gradually, letting your spotter assist as you lower your upper back and then your hips.',
    ],
  },
  'wger:1275': {
    name: 'Plantarflexion Stretch with Band',
    steps: [
      'Sit with one leg extended and loop the band around the ball of that foot. Hold both ends with your heel resting on the floor.',
      'Gently point your foot away from your shin against light tension. Pause briefly with your toes relaxed.',
      'Let your foot return slowly to neutral. Repeat with the other foot.',
    ],
  },
  'wger:1302': {
    name: 'JM Press',
    steps: [
      'Lie on a flat bench under a racked bar with safeties and a spotter. Start with a light bar held over your upper chest, hands about shoulder-width apart.',
      'Bend your elbows, keeping them raised as the bar comes down toward your upper chest. Stop short of your neck and face.',
      'Straighten your elbows to press the bar up. Return it securely to the rack after the set.',
    ],
  },
  'wger:1381': {
    name: 'Upper Back',
    steps: [
      'For a prone T raise, lie face down on a mat with your forehead supported. Reach both arms out to the sides, thumbs up.',
      'Draw your shoulder blades together and lift your arms slightly while keeping your chest on the mat.',
      'Pause briefly, then lower both arms without shrugging.',
    ],
  },
  'wger:1455': {
    name: 'Towel Superman',
    steps: [
      'Lie face down with your arms reaching forward. Hold a towel between your hands and gently pull its ends apart.',
      'Lift your hands slightly and bend your elbows out to the sides to bring the taut towel toward your upper chest. Keep your gaze down.',
      'Reach forward again, then lower your hands and release the tension.',
    ],
  },
  'wger:1496': {
    name: 'DB Upper Chest Variation',
    steps: [
      'For a standing underhand raise, hold a light dumbbell beside one thigh with your palm forward and elbow slightly bent.',
      'Sweep the weight forward and slightly across your body toward the opposite upper chest. Keep your torso still.',
      'Stop at shoulder height, lower along the same arc and change sides.',
    ],
  },
  'wger:1504': {
    name: 'Dumbbell Bradford press',
    steps: [
      'Start with empty hands to check shoulder comfort. Hold your hands just in front of your shoulders as if gripping two dumbbells.',
      'Trace a small arc just above your head toward the backs of your shoulders. Stop if you have to push your head forward or arch your back.',
      'Reverse the arc to the front. Use light dumbbells only after a coach checks your pain-free range.',
    ],
  },
  'wger:1516': {
    name: 'Handstand',
    steps: [
      'Practice on a clear mat with a spotter and an agreed exit. Start in a lunge and plant your palms shoulder-width apart.',
      'Kick up gently with one leg leading. Push through straight arms and bring your hips over your hands as your spotter steadies you.',
      'Separate your legs and lower one foot at a time, returning to the lunge.',
    ],
  },
  'wger:1575': {
    name: 'Standing Dowel Shoulder press',
    steps: [
      'For the standing front press, stand tall and hold a dowel just in front of your shoulders with hands slightly wider than shoulder width.',
      'Guide the dowel up past your face, keeping your ribs down and your feet planted.',
      'Finish with your arms overhead, then lower the dowel along the same path in front of you.',
    ],
  },
  'wger:1630': {
    name: 'Blaze',
    steps: [
      'Join the instructor briefing and check the setup for the treadmill, strength bench and combat bag.',
      'Follow the coach’s cues for each interval. Adjust the treadmill pace, choose manageable resistance and practice the demonstrated bag combination.',
      'Change zones during the instructed breaks. Finish with the class cooldown.',
    ],
  },
  'wger:1637': {
    name: 'Single arm row',
    steps: [
      'Set an incline bench facing a high cable with a single handle. Rest your chest on the pad and reach for the handle with one hand.',
      'Keep your chest supported and draw your elbow back to pull the handle toward the side of your ribs.',
      'Extend your arm slowly, keeping tension on the cable. Switch hands after the set.',
    ],
  },
  'wger:1717': {
    name: 'Single-arm overhead cable triceps extension',
    steps: [
      'Fit a single handle to a high pulley. Face away from the stack with one foot forward and the working elbow bent beside your head.',
      'Hold your upper arm still and straighten your elbow to move the handle forward and away from the pulley.',
      'Bend your elbow slowly to return. Change hands for the other side.',
    ],
  },
  'wger:1742': {
    name: 'Back Lever',
    steps: [
      'Use a low bar, mats and a trained spotter. Begin in a supported inverted tuck with both hands gripping the bar.',
      'Keep your arms straight while the spotter supports your hips. Lower toward a face-down horizontal hold, keeping your knees tucked until you can control the position.',
      'Tuck your legs and reverse the movement with assistance. Return your feet to the mat before releasing the bar.',
    ],
  },
  'wger:1755': {
    name: 'Shoulder Y-pull cable',
    steps: [
      'Set both pulleys low. Hold the left handle in your right hand and the right handle in your left, with the cables crossing in front.',
      'Keep your elbows slightly bent and sweep your arms diagonally up and apart to form a Y.',
      'Lower both handles slowly toward the opposite hips, keeping your torso still.',
    ],
  },
  'wger:1778': {
    name: 'Supino inclinado',
    steps: [
      'For a dumbbell incline press, use a bench set at a slight incline. Plant your feet and hold one dumbbell at each side of your upper chest.',
      'Keep your shoulder blades against the pad as you press the weights up over your chest.',
      'Lower the dumbbells slowly to the starting position with your wrists over your elbows.',
    ],
  },
  'wger:1905': {
    name: 'Pullback',
    steps: [
      'For a standing cable pullback, face a low pulley and hold the handle with both hands. Step back until the cable is taut and hinge at your hips.',
      'Draw the handle toward your waist as you straighten your hips. Finish tall with your elbows close to your sides.',
      'Extend your arms and hinge forward again slowly. Keep your back neutral throughout.',
    ],
  },
  'wger:1908': {
    name: 'Butterfly Superman',
    steps: [
      'Lie face down with fingers resting lightly behind your head and elbows out to the sides.',
      'Look down as you lift your upper chest and elbows slightly. Keep your hips on the floor and avoid pulling on your head.',
      'Pause briefly and lower your chest and elbows together.',
    ],
  },
  'wger:1919': {
    name: 'Extreme Pec Stretch',
    steps: [
      'For the bodyweight chest stretch, place one forearm against a doorway with your elbow at shoulder height.',
      'Step forward slightly until you feel a gentle stretch across your chest. Keep your shoulder relaxed and stay short of pain.',
      'Step back to release the stretch before changing sides. Add external load only under qualified supervision.',
    ],
  },
  'wger:1920': {
    name: 'Extreme Shoulder Stretch',
    steps: [
      'For the unloaded shoulder stretch, stand tall and loosely clasp your hands behind your hips.',
      'Straighten your arms and gently lift your hands away from your back without tipping forward. Stop at a mild stretch.',
      'Lower your hands before letting go. Have a coach check your range before considering added resistance.',
    ],
  },
  'wger:1921': {
    name: 'Extreme Lat Stretch',
    steps: [
      'For a supported lat stretch, kneel in front of a sturdy bench and rest your forearms on it.',
      'Ease your hips back and let your chest settle between your arms until you feel a stretch along your sides.',
      'Move your hips forward to release the stretch before lifting your arms. Keep this version unloaded.',
    ],
  },
  'wger:1924': {
    name: '3008 Abdominal Crunch',
    steps: [
      'On the gym80 3008, start with the lightest setting. Ask staff to check the foot pad position and show you the machine’s starting position.',
      'Use the supports shown on the machine diagram. Exhale and draw your ribs toward your pelvis, following the machine’s guided path.',
      'Return slowly to the starting position. Wait for the weight stack to settle before getting out.',
    ],
  },
  'wger:1939': {
    name: 'Neck CARs',
    steps: [
      'Sit tall with your shoulders relaxed. Gently lower your chin toward your chest.',
      'Trace a small, slow circle with your chin, moving to one side, up through a comfortable range and around the other side. Keep your torso still.',
      'Return to center and reverse direction. Stop if you feel pain or dizziness.',
    ],
  },
  'wger:1952': {
    name: 'SMR Glutes (lax ball)',
    steps: [
      'Sit on a mat with both hands behind you for support. Position a lacrosse ball under the fleshy outer part of one buttock, away from your tailbone.',
      'Support most of your weight with your hands and feet. Shift slightly over the ball, stopping if you feel tingling or shooting pain.',
      'Lift your hips off the ball before moving it to the other side.',
    ],
  },
  'wger:2486': {
    name: 'Recovery Bobbing',
    steps: [
      'Stand in shallow water with a swim instructor at the pool wall. Keep a hand on the edge and take a normal breath above the water.',
      'Bend your knees to dip your face into the water while gently blowing bubbles. Rise promptly for your next breath without holding your breath.',
      'Pause at the wall until breathing feels relaxed. Stay where you can stand.',
    ],
  },
  'wger:2531': {
    name: 'elbow lever',
    steps: [
      'On a mat, crouch with your palms planted and elbows bent. Brace your elbows against your lower abdomen and keep your toes on the floor.',
      'Lean forward gradually until your feet feel light. Lift them only if balanced, keeping your knees tucked before trying straight legs.',
      'Bend your knees and return your toes to the mat before shifting your weight back onto your feet.',
    ],
  },
  'wger:2536': {
    name: 'Bench Press Isometric',
    steps: [
      'For a mid-press hold, set the rack safeties with a spotter and check the setup with an empty bar. Lie down with feet planted.',
      'With your spotter ready, lower the bar from the top to the agreed midpoint. Keep your forearms upright and breathe through the pause.',
      'Press back up before your form changes and guide the bar into both hooks with your spotter.',
    ],
  },
  'wger:2537': {
    name: 'Overhead Press Isometric',
    steps: [
      'For a standing overhead hold, start with a light bar at the front of your shoulders. Plant both feet and brace your torso.',
      'Press the bar overhead and hold it steady over your shoulders. Keep your ribs down and breathe normally.',
      'Lower the bar to your shoulders under control before returning it to the rack.',
    ],
  },
  'wger:2645': {
    name: 'Squat -> Stand Coordination',
    steps: [
      'For the squat-to-stand mobility drill, stand with feet about shoulder-width apart. Bend your knees and reach down to hold your toes or ankles.',
      'Keeping your heels down, lower your hips into a squat and lift your chest between your arms.',
      'Keep your hands low as you raise your hips and gently straighten your knees. Release your grip before standing upright.',
    ],
  },
  'wger:2676': {
    name: 'Weighted neck flexion',
    steps: [
      'Have a qualified trainer check your bench position and select light resistance first. Lie face up and support your head as you set up.',
      'With the trainer supervising, keep the resistance secure and gently bring your chin toward your chest through a small, comfortable range.',
      'Return slowly to neutral. Remove the resistance before sitting up. Stop for pain, tingling or dizziness.',
    ],
  },
  'wger:2775': {
    name: 'German Hang',
    steps: [
      'Use a low bar with a gymnastics coach and a mat. Have the coach guide you into a feet-supported position with the bar behind you.',
      'Keep your feet planted and your arms straight. Bend your knees slightly to ease into a gentle shoulder stretch without dropping into a full hang.',
      'Stand up to take the tension off your shoulders. Release the bar only when your feet carry your weight.',
    ],
  },
};
