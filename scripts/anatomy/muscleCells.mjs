/**
 * FitWizard mesh name -> palette cells of human-muscle-rig v1.2.0
 * (catalog/structures.yaml of that project). Paired structures: the listed cell is
 * the body's right side, cell + 1 is its left.
 */
const PAIRED = {
  'pectoralis-major': [142, 144, 146],
  'pectoralis-minor': [148],
  'serratus-anterior': [140],
  'anterior-deltoid': [180],
  'lateral-deltoid': [182],
  'posterior-deltoid': [184],
  'latissimus-dorsi': [138],
  rhomboid: [154],
  'teres-major': [156],
  'teres-minor': [190],
  infraspinatus: [188],
  supraspinatus: [186],
  subscapularis: [192],
  biceps: [194, 196],
  brachialis: [200],
  brachioradialis: [210],
  triceps: [202, 204, 206],
  'forearm-flexors': [212, 214, 216, 218, 220, 222, 224, 226],
  'forearm-extensors': [228, 230, 232, 234, 236, 238],
  'external-oblique': [130],
  'gluteus-maximus': [240],
  'gluteus-medius': [242],
  'gluteus-minimus': [244],
  iliopsoas: [252, 254],
  'rectus-femoris': [258],
  'vastus-lateralis': [260],
  'vastus-medialis': [262],
  'vastus-intermedius': [264],
  adductor: [266, 268, 270, 272, 274],
  'biceps-femoris': [276, 278],
  semitendinosus: [280],
  semimembranosus: [282],
  gastrocnemius: [284, 286],
  soleus: [288],
  'tibialis-anterior': [298],
  sternocleidomastoid: [166],
};

/** One mesh covers both sides. */
const MIDLINE = {
  'trapezius-upper': [178],
  'trapezius-middle': [150],
  'trapezius-lower': [152],
  'erector-spinae': [158],
  'transverse-abdominis': [134],
};

/**
 * A muscle's own tendon or aponeurosis has a cell of its own in the model:
 * tendon cell -> muscle cell (right side; both + 1 for the left).
 */
export const TENDON_CELLS = {
  336: 256, // sartorius
  340: 258, // rectus femoris
  342: 260, // vastus lateralis
  344: 262, // vastus medialis
  346: 242, // gluteus medius
  350: 240, // gluteus maximus
  352: 266, // adductor longus
  356: 150, // trapezius, middle part
  360: 150,
  362: 152, // trapezius, lower part
  364: 144, // pectoralis major, sternocostal part
  366: 142, // pectoralis major, clavicular part
  368: 130, // external oblique
  370: 178, // trapezius, upper part
  372: 138, // latissimus dorsi
  374: 152,
  376: 178,
  378: 130,
  380: 152,
  382: 178,
};

/** The model has one rectus abdominis per side; the converter cuts it into three by height. */
export const RECTUS_CELL = 128;
export const ABS_SEGMENTS = ['abs-lower', 'abs-middle', 'abs-upper'];

export const MUSCLE_CELLS = {
  ...Object.fromEntries(
    Object.entries(PAIRED).flatMap(([name, cells]) => [
      [`${name}-right`, cells],
      [`${name}-left`, cells.map((cell) => cell + 1)],
    ]),
  ),
  ...Object.fromEntries(
    Object.entries(MIDLINE).map(([name, cells]) => [name, cells.flatMap((cell) => [cell, cell + 1])]),
  ),
  ...Object.fromEntries(ABS_SEGMENTS.map((name) => [name, [RECTUS_CELL, RECTUS_CELL + 1]])),
};
