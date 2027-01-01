import type { ExercisePrescription } from '@/types/fitness';

/** A day's exercises as they are moved: a superset stays together, anything else stands alone. */
export function exerciseBlocks(exercises: ExercisePrescription[]): ExercisePrescription[][] {
    const blocks: ExercisePrescription[][] = [];
    for (const exercise of exercises) {
        const block = blocks[blocks.length - 1];
        const group = block?.[block.length - 1].supersetGroup;
        if (group && group === exercise.supersetGroup) block.push(exercise);
        else blocks.push([exercise]);
    }
    return blocks;
}

/** Block `from` takes the place of block `to`. The same array comes back if nothing moves. */
export function moveBlock(exercises: ExercisePrescription[], from: number, to: number): ExercisePrescription[] {
    const blocks = exerciseBlocks(exercises);
    if (from === to || !blocks[from] || !blocks[to]) return exercises;
    const [moved] = blocks.splice(from, 1);
    blocks.splice(to, 0, moved);
    return blocks.flat();
}
