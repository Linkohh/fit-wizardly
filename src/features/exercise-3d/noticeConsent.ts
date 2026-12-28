/**
 * Whether the person has seen the download notice and asked for a guide during
 * this visit. Held in memory only, so nothing new is stored on the device.
 */
let accepted = false;

export function hasAcceptedExercise3DNotice(): boolean {
  return accepted;
}

export function acceptExercise3DNotice(): void {
  accepted = true;
}

export function resetExercise3DNoticeForTests(): void {
  accepted = false;
}
