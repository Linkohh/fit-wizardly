import type { GuardRequest, GuardResponse } from './_lib/guard.js';
import { handleApiNinjasExerciseSearchRequest } from '../src/lib/services/api/apiNinjasExerciseEndpoint.js';
import { createApiGuard, withGuardedCors } from './_lib/guard.js';

const guard = createApiGuard();

export default async function handler(req: GuardRequest, res: GuardResponse) {
  if (!guard(req, res)) return;
  await handleApiNinjasExerciseSearchRequest(req, withGuardedCors(res));
}
