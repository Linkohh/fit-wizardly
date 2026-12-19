import { handleDemo } from './_lib/exerciseDemo.js';
import { createApiGuard, type GuardRequest, type GuardResponse } from './_lib/guard.js';

const guard = createApiGuard();

export default async function handler(req: GuardRequest, res: GuardResponse) {
  if (guard(req, res)) await handleDemo(req, res);
}
