import type { VercelRequest, VercelResponse } from '@vercel/node';
import { handleWgerExerciseSearchRequest } from '../../src/lib/services/api/wgerEndpoints.js';
import { createApiGuard } from '../_lib/guard.js';

const guard = createApiGuard();

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!guard(req, res)) return;
  await handleWgerExerciseSearchRequest(req, res);
}
