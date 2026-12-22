import { describe, expect, it } from 'vitest';
import { isEquipmentAvailable, rankSwapCandidates } from './swapCandidates';
import type { Equipment, Exercise, MovementPattern, MuscleGroup } from '@/types/fitness';

let nextId = 0;
function exercise(name: string, overrides: Partial<Exercise> = {}): Exercise {
  nextId += 1;
  return {
    id: `ex-${nextId}`,
    name,
    primaryMuscles: ['chest'] as MuscleGroup[],
    secondaryMuscles: [] as MuscleGroup[],
    equipment: ['dumbbells'] as Equipment[],
    patterns: ['horizontal_push'] as MovementPattern[],
    contraindications: [],
    cues: [],
    ...overrides,
  };
}

const current = exercise('Barbell Bench Press', {
  equipment: ['barbell', 'bench'],
  type: 'strength',
  category: 'strength',
});
const names = (list: Exercise[]) => list.map((item) => item.name);

describe('isEquipmentAvailable', () => {
  it('needs every piece of equipment, but bodyweight is always available', () => {
    const needsTwo = exercise('Dip', { equipment: ['bench', 'bodyweight'] as Equipment[] });

    expect(isEquipmentAvailable(needsTwo, ['bench'])).toBe(true);
    expect(isEquipmentAvailable(needsTwo, ['dumbbells'])).toBe(false);
    expect(isEquipmentAvailable(exercise('Push-Up', { equipment: ['bodyweight'] }), ['dumbbells'])).toBe(true);
    expect(isEquipmentAvailable(exercise('Floor Move', { equipment: [] }), ['dumbbells'])).toBe(false);
  });

  it('allows everything when no equipment list is given', () => {
    const heavy = exercise('Lift', { equipment: ['barbell', 'cables'] as Equipment[] });

    expect(isEquipmentAvailable(heavy, undefined)).toBe(true);
    expect(isEquipmentAvailable(heavy, [])).toBe(false);
  });
});

describe('rankSwapCandidates without a search', () => {
  it('requires a shared main muscle or movement pattern', () => {
    const database = [
      exercise('Dumbbell Press'),
      exercise('Leg Curl', { primaryMuscles: ['hamstrings'], patterns: ['isolation'] }),
      exercise('Push Variation', { primaryMuscles: ['triceps'], patterns: ['horizontal_push'] }),
    ];

    expect(names(rankSwapCandidates(database, current))).toEqual(['Dumbbell Press', 'Push Variation']);
  });

  it('ranks before it cuts: the best match is first even when it is last in the database', () => {
    const filler = Array.from({ length: 30 }, (_, i) =>
      exercise(`Filler ${i}`, { patterns: ['isolation'], equipment: ['cables'] })
    );
    const best = exercise('Incline Barbell Press', {
      equipment: ['barbell', 'bench'],
      type: 'strength',
      category: 'strength',
    });

    const result = rankSwapCandidates([...filler, best], current, { limit: 3 });

    expect(result).toHaveLength(3);
    expect(result[0].name).toBe('Incline Barbell Press');
  });

  it('prefers the closer replacement: same muscle and pattern beat muscle only', () => {
    const musclesOnly = exercise('Cable Crossover', { patterns: ['isolation'] });
    const musclesAndPattern = exercise('Dumbbell Press');

    expect(names(rankSwapCandidates([musclesOnly, musclesAndPattern], current))).toEqual([
      'Dumbbell Press',
      'Cable Crossover',
    ]);
  });

  it('never lists the current exercise or a duplicate by name', () => {
    const twin = exercise('barbell bench press');
    const first = exercise('Dumbbell Press');
    const duplicate = exercise('Dumbbell  Press', { primaryMuscles: ['chest'] });
    const database = [current, twin, first, duplicate];

    expect(names(rankSwapCandidates(database, current))).toEqual(['Dumbbell Press']);
  });

  it('respects equipment with the generator rule', () => {
    const database = [
      exercise('Dumbbell Press', { equipment: ['dumbbells'] }),
      exercise('Cable Fly', { equipment: ['cables'] }),
      exercise('Bench Dip', { equipment: ['bench', 'bodyweight'] }),
      exercise('Needs Two', { equipment: ['dumbbells', 'cables'] }),
    ];

    expect(names(rankSwapCandidates(database, current, { allowedEquipment: ['dumbbells', 'bench'] })).sort()).toEqual([
      'Bench Dip',
      'Dumbbell Press',
    ]);
  });

  it('honors the limit and returns nothing for an empty database', () => {
    const many = Array.from({ length: 10 }, (_, i) => exercise(`Press ${i}`));

    expect(rankSwapCandidates(many, current, { limit: 4 })).toHaveLength(4);
    expect(rankSwapCandidates([], current)).toEqual([]);
  });

  it('is stable: equal candidates keep database order', () => {
    const database = ['Alpha', 'Bravo', 'Cobra'].map((name) => exercise(`${name} X`));

    expect(names(rankSwapCandidates(database, current))).toEqual(['Alpha X', 'Bravo X', 'Cobra X']);
  });
});

describe('rankSwapCandidates with a search', () => {
  const database = [
    exercise('Dumbbell Press'),
    exercise('Goblet Squat', { primaryMuscles: ['quads'], patterns: ['squat'], equipment: ['dumbbells'] }),
    exercise('Squat Jump', { primaryMuscles: ['quads'], patterns: ['squat'], equipment: ['bodyweight'] }),
    exercise('Back Squat', { primaryMuscles: ['quads'], patterns: ['squat'], equipment: ['barbell'] }),
  ];

  it('is not limited to the same pattern or muscle', () => {
    expect(names(rankSwapCandidates(database, current, { search: 'squat' }))).toContain('Goblet Squat');
  });

  it('ranks the text fit first, then the closer replacement', () => {
    const result = rankSwapCandidates(database, current, { search: 'squat' });

    // "Squat Jump" starts with the search. The other two tie on text (the word starts a
    // later word), so the one sharing the barbell with the current exercise comes first.
    expect(names(result)).toEqual(['Squat Jump', 'Back Squat', 'Goblet Squat']);
  });

  it('ranks a match inside a word below a match at the start of a word', () => {
    const withInner = [exercise('Bodysquat Hold', { equipment: ['bodyweight'] }), ...database];

    expect(names(rankSwapCandidates(withInner, current, { search: 'squat' })).slice(-1)).toEqual(['Bodysquat Hold']);
  });

  it('still respects equipment', () => {
    const result = rankSwapCandidates(database, current, { search: 'squat', allowedEquipment: ['dumbbells'] });

    expect(names(result)).toEqual(['Squat Jump', 'Goblet Squat']);
  });

  it('matches several words, accents and muscle or equipment words', () => {
    expect(names(rankSwapCandidates(database, current, { search: 'goblet sq' }))).toEqual(['Goblet Squat']);
    expect(names(rankSwapCandidates(database, current, { search: 'QUADS barbell' }))).toEqual(['Back Squat']);
    expect(rankSwapCandidates(database, current, { search: 'zzzz' })).toEqual([]);
  });

  it('treats a blank search as no search', () => {
    expect(names(rankSwapCandidates(database, current, { search: '   ' }))).toEqual(['Dumbbell Press']);
  });
});
