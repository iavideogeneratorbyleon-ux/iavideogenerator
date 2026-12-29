export type ProductionLanguage = 'en' | 'es';

export function isProductionLanguage(value: unknown): value is ProductionLanguage {
  return value === 'en' || value === 'es';
}

export type ProductKey = 'studio_lite' | 'director_studio' | 'blueprints' | 'memories';

export type PlanKey = 'free_trial' | 'pay_per_video' | 'pro' | 'unlimited';

export type AspectRatio = '9:16' | '16:9' | '1:1';

export type VideoResolution = '720p' | '1080p';
