import type { GuardRequest, GuardResponse } from './_lib/guard.js';
import { handleWgerProxyRequest } from '../src/lib/services/api/wgerEndpoints.js';
import { createApiGuard } from './_lib/guard.js';

const guard = createApiGuard();

/** The handler lives in src/lib so the Vite dev server runs the very same code. */
export default async function handler(req: GuardRequest, res: GuardResponse) {
  if (!guard(req, res)) return;
  await handleWgerProxyRequest(req, res);
}
