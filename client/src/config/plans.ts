// client/src/config/plans.ts
import studioLitePlans from '../../../server/config/studioLitePlans.json';

export const STUDIO_LITE_PLANS = studioLitePlans;
export type PlanKey = keyof typeof STUDIO_LITE_PLANS;
export type ProductKey = 'studio_lite' | 'director_studio' | 'blueprints' | 'memories';

export interface PlanPolicy {
  key: PlanKey;
  allowProVoices: boolean;
  allowCustomOverrides: boolean;
  allowCustomScript: boolean;
  maxDurationSeconds: number;
  defaultDurationSeconds: number;
  sceneRange: string;
}

function getPlanPolicy(key: PlanKey): PlanPolicy {
  const policy = STUDIO_LITE_PLANS[key];
  return { ...policy, key, maxDurationSeconds: Math.max(...policy.allowedDurationsSec) };
}

export const PLAN_POLICIES: Record<PlanKey, PlanPolicy> = {
  free_trial: getPlanPolicy('free_trial'),
  pay_per_video: getPlanPolicy('pay_per_video'),
  pro: getPlanPolicy('pro'),
  unlimited: getPlanPolicy('unlimited')
};
