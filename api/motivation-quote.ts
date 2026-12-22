import type { GuardRequest, GuardResponse } from './_lib/guard.js';
import { handleMotivationQuoteRequest } from '../src/lib/motivation/motivationQuoteEndpoint.js';
import { createApiGuard, withGuardedCors } from './_lib/guard.js';

const guard = createApiGuard();

export default async function handler(req: GuardRequest, res: GuardResponse) {
  if (!guard(req, res)) return;
  await handleMotivationQuoteRequest(req, withGuardedCors(res));
}
