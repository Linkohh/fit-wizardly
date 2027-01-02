import type { GuardRequest, GuardResponse } from './_lib/guard.js';
import { handleExercise3DProxyRequest } from '../src/lib/services/api/exercise3dEndpoints.js';
import { createApiGuard, createRateLimiter } from './_lib/guard.js';

/** One guide needs several files (clip, rig, equipment, skin), so the cap is higher than the default. */
const guard = createApiGuard({
  methods: ['GET', 'HEAD'],
  limiter: createRateLimiter({ limit: 180 }),
});

/** The handler lives in src/lib so the Vite dev server runs the very same code. */
export default async function handler(req: GuardRequest, res: GuardResponse) {
  if (!guard(req, res)) return;
  await handleExercise3DProxyRequest(req, res);
}
