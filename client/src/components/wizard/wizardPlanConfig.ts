import { getTranslations } from "../../i18n";
//wizardPlanConfig
import { STUDIO_LITE_PLANS, type PlanKey } from '../../config/plans';

export type PlanTier = PlanKey;
export type AllowedDurationSec = 30 | 60 | 90;
export type AspectRatioOption = '9:16' | '16:9' | '1:1';
export type ResolutionOption = '720p' | '1080p';
export type WizardInputMode = 'idea' | 'custom_script';
const studioLiteMediaModes = ['static_only', 'motion_image', 'mixed', 'short_video_clips'] as const;
export type WizardMediaMode = typeof studioLiteMediaModes[number];

export function getWizardMediaModeIssue(
  mode: string,
  plan: PlanTier,
  catalog?: { availableForPlan?: boolean; operationallyAvailable?: boolean }
) {
  if (!studioLiteMediaModes.some(key => key === mode)) return 'invalid';
  const allowed = STUDIO_LITE_PLANS[plan].allowedMediaModes;
  const eligible = mode === 'short_video_clips' ? plan !== 'free_trial' :
    allowed === 'all' || (Array.isArray(allowed) && allowed.includes(mode));
  if (!eligible) return 'plan';
  if (mode === 'short_video_clips' || catalog?.operationallyAvailable === false) return 'unavailable';
  return catalog?.availableForPlan === false ? 'plan' : null;
}

export type WizardNarrationMode = 'hook_and_cta' | 'continuous' | 'custom';

export type PlanOptionAccessRule<T extends string> =
  | { mode: 'all'; locked?: T[] }
  | { mode: 'allowlist'; allowed: T[]; locked?: T[] };

export interface PresetCategoryDefinition {
  id: string;
  basePreset: string;
  defaultVariantId?: string;
  badge: { en: string; es: string };
  label: { en: string; es: string };
  description: { en: string; es: string };
  isPaidOnly?: boolean;
}

export interface PresetVariantDefinition {
  id: string;
  categoryId: string;
  basePreset: string;
  suggestedVisualStyle: string;
  motion: string;
  badge: { en: string; es: string };
  label: { en: string; es: string };
  description: { en: string; es: string };
  isPaidOnly?: boolean;
}

export interface PlanWizardPolicy {
  tier: PlanTier;
  label: { en: string; es: string };
  allowedDurationsSec: AllowedDurationSec[];
  defaultDurationSec: AllowedDurationSec;
  categories: PlanOptionAccessRule<string>;
  defaultCategoryId: string;
  variantsDisabled: boolean;
  variants: PlanOptionAccessRule<string>;
  defaultPresetId: string;
  styleFormats: PlanOptionAccessRule<string>;
  defaultStyleFormatId: string;
  allowedAspectRatios: AspectRatioOption[];
  defaultAspectRatio: AspectRatioOption;
  allowedResolutions: ResolutionOption[];
  defaultResolution: ResolutionOption;
  allowedModes: WizardInputMode[];
  allowCustomScript: boolean;
  allowedNarrationModes: WizardNarrationMode[];
  defaultNarrationMode: WizardNarrationMode;
  allowCustomNarrationHooks: boolean;
  maxCustomHookLength: number;
  allowProVoices: boolean;
  allowSubtitles: boolean;
  subtitleMode: 'static' | 'preset_styled';
  watermarkRequired: boolean;
  initialCredits: number;
  videoCreditCost: number;
  minCreditsToGenerate: number;
}

export interface GlobalAdminPlanConfig {
  version: number;
  updatedAt: string;
  creditRules: {
    freeTrialInitialCredits: number;
    videoCreditCost: number;
    minCreditsToGenerate: number;
  };
  plans: Record<PlanTier, PlanWizardPolicy>;
}

export const PRESET_CATEGORY_ITEMS: PresetCategoryDefinition[] = [
  {
    id: 'educational_and_explanatory',
    basePreset: 'educational',
    badge: { en: getTranslations('en').uiText.wizardPlanConfig.freeTrial, es: getTranslations('es').uiText.wizardPlanConfig.freeTrial },
    label: {
      en: getTranslations('en').uiText.wizardPlanConfig.educationalExplanatory,
      es: getTranslations('es').uiText.wizardPlanConfig.educationalExplanatory,
    },
    description: {
      en: getTranslations('en').uiText.wizardPlanConfig.structuredBreakdownsClearNarrationAndLearningFriendly,
      es: getTranslations('es').uiText.wizardPlanConfig.structuredBreakdownsClearNarrationAndLearningFriendly,
    },
  },
  {
    id: 'travel_and_nature',
    basePreset: 'travel_nature',
    badge: { en: getTranslations('en').uiText.wizardPlanConfig.freeTrial, es: getTranslations('es').uiText.wizardPlanConfig.freeTrial },
    label: { en: getTranslations('en').uiText.wizardPlanConfig.travelNature, es: getTranslations('es').uiText.wizardPlanConfig.travelNature },
    description: {
      en: getTranslations('en').uiText.wizardPlanConfig.scenicPerspectivesFluidCameraMotionAndGrounded,
      es: getTranslations('es').uiText.wizardPlanConfig.scenicPerspectivesFluidCameraMotionAndGrounded,
    },
  },
  {
    id: 'corporate_and_business',
    basePreset: 'corporate_pro',
    badge: { en: getTranslations('en').uiText.wizardPlanConfig.freeTrial, es: getTranslations('es').uiText.wizardPlanConfig.freeTrial },
    label: { en: getTranslations('en').uiText.wizardPlanConfig.corporateBusiness, es: getTranslations('es').uiText.wizardPlanConfig.corporateBusiness },
    description: {
      en: getTranslations('en').uiText.wizardPlanConfig.cleanVisualHierarchyPoisedToneAndStructured,
      es: getTranslations('es').uiText.wizardPlanConfig.cleanVisualHierarchyPoisedToneAndStructured,
    },
  },
  {
    id: 'cinematographic',
    basePreset: 'cinematic',
    badge: { en: getTranslations('en').uiText.wizardPlanConfig.plan, es: getTranslations('es').uiText.wizardPlanConfig.plan },
    label: { en: getTranslations('en').uiText.wizardPlanConfig.cinematographic, es: getTranslations('es').uiText.wizardPlanConfig.cinematographic },
    description: {
      en: getTranslations('en').uiText.wizardPlanConfig.dramaticLightingCuratedFramingAndExpressiveEmotional,
      es: getTranslations('es').uiText.wizardPlanConfig.dramaticLightingCuratedFramingAndExpressiveEmotional,
    },
    isPaidOnly: true,
  },
  {
    id: 'storytelling_and_narrative',
    basePreset: 'storytelling',
    badge: { en: getTranslations('en').uiText.wizardPlanConfig.plan, es: getTranslations('es').uiText.wizardPlanConfig.plan },
    label: {
      en: getTranslations('en').uiText.wizardPlanConfig.storytellingNarrative,
      es: getTranslations('es').uiText.wizardPlanConfig.storytellingNarrative,
    },
    description: {
      en: getTranslations('en').uiText.wizardPlanConfig.setupRisingTensionAndResolutionWithCharacter,
      es: getTranslations('es').uiText.wizardPlanConfig.setupRisingTensionAndResolutionWithCharacter,
    },
    isPaidOnly: true,
  },
  {
    id: 'animation_and_entertainment',
    basePreset: 'animated_entertainment',
    badge: { en: getTranslations('en').uiText.wizardPlanConfig.plan, es: getTranslations('es').uiText.wizardPlanConfig.plan },
    label: {
      en: getTranslations('en').uiText.wizardPlanConfig.animationEntertainment,
      es: getTranslations('es').uiText.wizardPlanConfig.animationEntertainment,
    },
    description: {
      en: getTranslations('en').uiText.wizardPlanConfig.stylizedWorldsExpressiveStagingAndDynamicMotion,
      es: getTranslations('es').uiText.wizardPlanConfig.stylizedWorldsExpressiveStagingAndDynamicMotion,
    },
    isPaidOnly: true,
  },
  {
    id: 'social_and_viral',
    basePreset: 'viral_social',
    badge: { en: getTranslations('en').uiText.wizardPlanConfig.plan, es: getTranslations('es').uiText.wizardPlanConfig.plan },
    label: { en: getTranslations('en').uiText.wizardPlanConfig.socialViral, es: getTranslations('es').uiText.wizardPlanConfig.socialViral },
    description: {
      en: getTranslations('en').uiText.wizardPlanConfig.fastRetentionPunchyDeliveryAndHighEnergy,
      es: getTranslations('es').uiText.wizardPlanConfig.fastRetentionPunchyDeliveryAndHighEnergy,
    },
    isPaidOnly: true,
  },
  {
    id: 'motivational_and_inspirational',
    basePreset: 'motivational',
    badge: { en: getTranslations('en').uiText.wizardPlanConfig.plan, es: getTranslations('es').uiText.wizardPlanConfig.plan },
    label: {
      en: getTranslations('en').uiText.wizardPlanConfig.motivationalInspirational,
      es: getTranslations('es').uiText.wizardPlanConfig.motivationalInspirational,
    },
    description: {
      en: getTranslations('en').uiText.wizardPlanConfig.upliftingArcMemorableLinesAndProgressiveEmotional,
      es: getTranslations('es').uiText.wizardPlanConfig.upliftingArcMemorableLinesAndProgressiveEmotional,
    },
    isPaidOnly: true,
  },
  {
    id: 'technology_and_futuristic',
    basePreset: 'tech_futuristic',
    badge: { en: getTranslations('en').uiText.wizardPlanConfig.plan, es: getTranslations('es').uiText.wizardPlanConfig.plan },
    label: {
      en: getTranslations('en').uiText.wizardPlanConfig.technologyFuturistic,
      es: getTranslations('es').uiText.wizardPlanConfig.technologyFuturistic,
    },
    description: {
      en: getTranslations('en').uiText.wizardPlanConfig.modernTechnicalClarityDigitalAestheticsAndForward,
      es: getTranslations('es').uiText.wizardPlanConfig.modernTechnicalClarityDigitalAestheticsAndForward,
    },
    isPaidOnly: true,
  },
];

const ALL_CATEGORY_IDS = PRESET_CATEGORY_ITEMS.map((c) => c.id);

// Preset variants disabled in Studio Lite to simplify generation flow
export const PRESET_VARIANT_ITEMS: PresetVariantDefinition[] = [];

export const GLOBAL_ADMIN_PLAN_CONFIG: GlobalAdminPlanConfig = {
  version: 3,
  updatedAt: '2026-12-03T00:00:00.000Z',
  creditRules: {
    freeTrialInitialCredits: STUDIO_LITE_PLANS.free_trial.credits.initialCredits,
    videoCreditCost: STUDIO_LITE_PLANS.free_trial.credits.videoCreditCost,
    minCreditsToGenerate: STUDIO_LITE_PLANS.free_trial.credits.minCreditsToGenerate,
  },
  plans: {
    free_trial: {
      tier: 'free_trial',
      label: { en: getTranslations('en').uiText.wizardPlanConfig.freeTrial2, es: getTranslations('es').uiText.wizardPlanConfig.freeTrial2 },
      allowedDurationsSec: STUDIO_LITE_PLANS.free_trial.allowedDurationsSec as AllowedDurationSec[],
      defaultDurationSec: STUDIO_LITE_PLANS.free_trial.defaultDurationSeconds as AllowedDurationSec,
      categories: {
        mode: 'allowlist',
        allowed: [
          'educational_and_explanatory',
          'travel_and_nature',
          'corporate_and_business',
        ],
        locked: ALL_CATEGORY_IDS.filter(
          (id) =>
            ![
              'educational_and_explanatory',
              'travel_and_nature',
              'corporate_and_business',
            ].includes(id)
        ),
      },
      defaultCategoryId: 'educational_and_explanatory',
      variantsDisabled: true,
      variants: { mode: 'allowlist', allowed: [], locked: [] },
      defaultPresetId: 'educational',
      styleFormats: {
        mode: 'allowlist',
        allowed: STUDIO_LITE_PLANS.free_trial.allowedVisualStyles,
        locked: [],
      },
      defaultStyleFormatId: 'minimalist_flat',
      allowedAspectRatios: STUDIO_LITE_PLANS.free_trial.allowedAspectRatios as AspectRatioOption[],
      defaultAspectRatio: STUDIO_LITE_PLANS.free_trial.defaultAspectRatio as AspectRatioOption,
      allowedResolutions: STUDIO_LITE_PLANS.free_trial.allowedResolutions as ResolutionOption[],
      defaultResolution: STUDIO_LITE_PLANS.free_trial.defaultResolution as ResolutionOption,
      allowedModes: STUDIO_LITE_PLANS.free_trial.allowCustomScript ? ['idea', 'custom_script'] : ['idea'],
      allowCustomScript: STUDIO_LITE_PLANS.free_trial.allowCustomScript,
      allowedNarrationModes: ['hook_and_cta', 'continuous'],
      defaultNarrationMode: 'hook_and_cta',
      allowCustomNarrationHooks: STUDIO_LITE_PLANS.free_trial.allowCustomNarrationHooks,
      maxCustomHookLength: STUDIO_LITE_PLANS.free_trial.maxCustomHookLength,
      allowProVoices: STUDIO_LITE_PLANS.free_trial.allowProVoices,
      allowSubtitles: true,
      subtitleMode: 'static',
      watermarkRequired: STUDIO_LITE_PLANS.free_trial.watermarkRequired,
      initialCredits: STUDIO_LITE_PLANS.free_trial.credits.initialCredits,
      videoCreditCost: STUDIO_LITE_PLANS.free_trial.credits.videoCreditCost,
      minCreditsToGenerate: STUDIO_LITE_PLANS.free_trial.credits.minCreditsToGenerate,
    },
    pay_per_video: {
      tier: 'pay_per_video',
      label: { en: getTranslations('en').uiText.wizardPlanConfig.payPerVideo, es: getTranslations('es').uiText.wizardPlanConfig.payPerVideo },
      allowedDurationsSec: STUDIO_LITE_PLANS.pay_per_video.allowedDurationsSec as AllowedDurationSec[],
      defaultDurationSec: STUDIO_LITE_PLANS.pay_per_video.defaultDurationSeconds as AllowedDurationSec,
      categories: { mode: 'all', locked: [] },
      defaultCategoryId: 'educational_and_explanatory',
      variantsDisabled: true,
      variants: { mode: 'allowlist', allowed: [], locked: [] },
      defaultPresetId: 'educational',
      styleFormats: { mode: 'all', locked: [] },
      defaultStyleFormatId: 'minimalist_flat',
      allowedAspectRatios: STUDIO_LITE_PLANS.pay_per_video.allowedAspectRatios as AspectRatioOption[],
      defaultAspectRatio: STUDIO_LITE_PLANS.pay_per_video.defaultAspectRatio as AspectRatioOption,
      allowedResolutions: STUDIO_LITE_PLANS.pay_per_video.allowedResolutions as ResolutionOption[],
      defaultResolution: STUDIO_LITE_PLANS.pay_per_video.defaultResolution as ResolutionOption,
      allowedModes: STUDIO_LITE_PLANS.pay_per_video.allowCustomScript ? ['idea', 'custom_script'] : ['idea'],
      allowCustomScript: STUDIO_LITE_PLANS.pay_per_video.allowCustomScript,
      allowedNarrationModes: ['hook_and_cta', 'continuous', 'custom'],
      defaultNarrationMode: 'hook_and_cta',
      allowCustomNarrationHooks: STUDIO_LITE_PLANS.pay_per_video.allowCustomNarrationHooks,
      maxCustomHookLength: STUDIO_LITE_PLANS.pay_per_video.maxCustomHookLength,
      allowProVoices: STUDIO_LITE_PLANS.pay_per_video.allowProVoices,
      allowSubtitles: true,
      subtitleMode: 'preset_styled',
      watermarkRequired: STUDIO_LITE_PLANS.pay_per_video.watermarkRequired,
      initialCredits: STUDIO_LITE_PLANS.pay_per_video.credits.initialCredits,
      videoCreditCost: STUDIO_LITE_PLANS.pay_per_video.credits.videoCreditCost,
      minCreditsToGenerate: STUDIO_LITE_PLANS.pay_per_video.credits.minCreditsToGenerate,
    },
    pro: {
      tier: 'pro',
      label: { en: getTranslations('en').uiText.wizardPlanConfig.pro, es: getTranslations('es').uiText.wizardPlanConfig.pro },
      allowedDurationsSec: STUDIO_LITE_PLANS.pro.allowedDurationsSec as AllowedDurationSec[],
      defaultDurationSec: STUDIO_LITE_PLANS.pro.defaultDurationSeconds as AllowedDurationSec,
      categories: { mode: 'all', locked: [] },
      defaultCategoryId: 'educational_and_explanatory',
      variantsDisabled: true,
      variants: { mode: 'allowlist', allowed: [], locked: [] },
      defaultPresetId: 'cinematic',
      styleFormats: { mode: 'all', locked: [] },
      defaultStyleFormatId: 'realistic',
      allowedAspectRatios: STUDIO_LITE_PLANS.pro.allowedAspectRatios as AspectRatioOption[],
      defaultAspectRatio: STUDIO_LITE_PLANS.pro.defaultAspectRatio as AspectRatioOption,
      allowedResolutions: STUDIO_LITE_PLANS.pro.allowedResolutions as ResolutionOption[],
      defaultResolution: STUDIO_LITE_PLANS.pro.defaultResolution as ResolutionOption,
      allowedModes: STUDIO_LITE_PLANS.pro.allowCustomScript ? ['idea', 'custom_script'] : ['idea'],
      allowCustomScript: STUDIO_LITE_PLANS.pro.allowCustomScript,
      allowedNarrationModes: ['hook_and_cta', 'continuous', 'custom'],
      defaultNarrationMode: 'hook_and_cta',
      allowCustomNarrationHooks: STUDIO_LITE_PLANS.pro.allowCustomNarrationHooks,
      maxCustomHookLength: STUDIO_LITE_PLANS.pro.maxCustomHookLength,
      allowProVoices: STUDIO_LITE_PLANS.pro.allowProVoices,
      allowSubtitles: true,
      subtitleMode: 'preset_styled',
      watermarkRequired: STUDIO_LITE_PLANS.pro.watermarkRequired,
      initialCredits: STUDIO_LITE_PLANS.pro.credits.initialCredits,
      videoCreditCost: STUDIO_LITE_PLANS.pro.credits.videoCreditCost,
      minCreditsToGenerate: STUDIO_LITE_PLANS.pro.credits.minCreditsToGenerate,
    },
    unlimited: {
      tier: 'unlimited',
      label: { en: getTranslations('en').uiText.wizardPlanConfig.unlimited, es: getTranslations('es').uiText.wizardPlanConfig.unlimited },
      allowedDurationsSec: STUDIO_LITE_PLANS.unlimited.allowedDurationsSec as AllowedDurationSec[],
      defaultDurationSec: STUDIO_LITE_PLANS.unlimited.defaultDurationSeconds as AllowedDurationSec,
      categories: { mode: 'all', locked: [] },
      defaultCategoryId: 'educational_and_explanatory',
      variantsDisabled: true,
      variants: { mode: 'allowlist', allowed: [], locked: [] },
      defaultPresetId: 'cinematic',
      styleFormats: { mode: 'all', locked: [] },
      defaultStyleFormatId: 'realistic',
      allowedAspectRatios: STUDIO_LITE_PLANS.unlimited.allowedAspectRatios as AspectRatioOption[],
      defaultAspectRatio: STUDIO_LITE_PLANS.unlimited.defaultAspectRatio as AspectRatioOption,
      allowedResolutions: STUDIO_LITE_PLANS.unlimited.allowedResolutions as ResolutionOption[],
      defaultResolution: STUDIO_LITE_PLANS.unlimited.defaultResolution as ResolutionOption,
      allowedModes: STUDIO_LITE_PLANS.unlimited.allowCustomScript ? ['idea', 'custom_script'] : ['idea'],
      allowCustomScript: STUDIO_LITE_PLANS.unlimited.allowCustomScript,
      allowedNarrationModes: ['hook_and_cta', 'continuous', 'custom'],
      defaultNarrationMode: 'hook_and_cta',
      allowCustomNarrationHooks: STUDIO_LITE_PLANS.unlimited.allowCustomNarrationHooks,
      maxCustomHookLength: STUDIO_LITE_PLANS.unlimited.maxCustomHookLength,
      allowProVoices: STUDIO_LITE_PLANS.unlimited.allowProVoices,
      allowSubtitles: true,
      subtitleMode: 'preset_styled',
      watermarkRequired: STUDIO_LITE_PLANS.unlimited.watermarkRequired,
      initialCredits: STUDIO_LITE_PLANS.unlimited.credits.initialCredits,
      videoCreditCost: STUDIO_LITE_PLANS.unlimited.credits.videoCreditCost,
      minCreditsToGenerate: STUDIO_LITE_PLANS.unlimited.credits.minCreditsToGenerate,
    },
  },
};

export function normalizePlanTier(rawPlan?: string | null): PlanTier {
  const normalized = String(rawPlan || 'free_trial')
    .trim()
    .toLowerCase();
  if (
    normalized === 'free_trial' ||
    normalized === 'pay_per_video' ||
    normalized === 'pro' ||
    normalized === 'unlimited'
  ) {
    return normalized;
  }
  return 'free_trial';
}

export function getPlanWizardPolicy(
  rawPlan?: string | null,
  config: GlobalAdminPlanConfig = GLOBAL_ADMIN_PLAN_CONFIG
): PlanWizardPolicy {
  const tier = normalizePlanTier(rawPlan);
  return config.plans[tier] ?? config.plans.free_trial;
}

export type WizardPlanKey = 'free_trial' | 'pay_per_video' | 'pro' | 'unlimited';

export function getOptionAccessState<T extends string>(
  rule: PlanOptionAccessRule<T>,
  optionId: T,
  explicitPaidFlag?: boolean
): { enabled: boolean; locked: boolean } {
  const lockedSet = new Set(rule.locked ?? []);
  if (lockedSet.has(optionId)) {
    return { enabled: false, locked: true };
  }

  if (rule.mode === 'all') {
    return { enabled: true, locked: false };
  }

  const allowedSet = new Set(rule.allowed);
  const inAllowlist = allowedSet.has(optionId);
  if (explicitPaidFlag) {
    return { enabled: false, locked: true };
  }
  return { enabled: inAllowlist, locked: !inAllowlist };
}

export function evaluateCreditGate(params: {
  rawPlan?: string | null;
  credits?: number | null;
  config?: GlobalAdminPlanConfig;
}): {
  canGenerate: boolean;
  planTier: PlanTier;
  remainingCredits: number;
  requiredCredits: number;
  videoCreditCost: number;
} {
  const cfg = params.config ?? GLOBAL_ADMIN_PLAN_CONFIG;
  const policy = getPlanWizardPolicy(params.rawPlan, cfg);
  const remainingCredits =
    typeof params.credits === 'number' ? params.credits : 0;
  const requiredCredits = policy.minCreditsToGenerate;
  const videoCreditCost = policy.videoCreditCost;

  if (policy.tier === 'unlimited' && requiredCredits === 0) {
    return {
      canGenerate: true,
      planTier: policy.tier,
      remainingCredits,
      requiredCredits: 0,
      videoCreditCost,
    };
  }

  return {
    canGenerate: remainingCredits >= requiredCredits,
    planTier: policy.tier,
    remainingCredits,
    requiredCredits,
    videoCreditCost,
  };
}
