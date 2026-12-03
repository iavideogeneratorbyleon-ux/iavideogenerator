//wizardPlanConfig
export type PlanTier = 'free_trial' | 'pay_per_video' | 'pro' | 'unlimited';
export type AllowedDurationSec = 30 | 60 | 90;
export type AspectRatioOption = '9:16' | '16:9' | '1:1';
export type ResolutionOption = '720p' | '1080p';
export type WizardInputMode = 'idea' | 'custom_script';
export type WizardMediaMode =
  | 'motion'
  | 'image_motion'
  | 'stock'
  | 'short_video_clips';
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
  presets: PlanOptionAccessRule<string>;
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
    badge: { en: 'Free Trial', es: 'Prueba Gratis' },
    label: {
      en: 'Educational & Explanatory',
      es: 'Educativo y Explicativo',
    },
    description: {
      en: 'Structured breakdowns, clear narration, and learning-friendly pacing.',
      es: 'Explicaciones claras y estructuradas con ritmo fácil de seguir.',
    },
  },
  {
    id: 'travel_and_nature',
    basePreset: 'travel_nature',
    badge: { en: 'Free Trial', es: 'Prueba Gratis' },
    label: { en: 'Travel & Nature', es: 'Viajes y Naturaleza' },
    description: {
      en: 'Scenic perspectives, fluid camera motion, and grounded storytelling.',
      es: 'Escenarios amplios, movimiento fluido y narrativa documental.',
    },
  },
  {
    id: 'corporate_and_business',
    basePreset: 'corporate_pro',
    badge: { en: 'Free Trial', es: 'Prueba Gratis' },
    label: { en: 'Corporate & Business', es: 'Corporativo y Negocios' },
    description: {
      en: 'Clean visual hierarchy, poised tone, and structured clarity.',
      es: 'Jerarquía visual limpia, tono sobrio y claridad ejecutiva.',
    },
  },
  {
    id: 'cinematographic',
    basePreset: 'cinematic',
    badge: { en: 'Plan+', es: 'Plan+' },
    label: { en: 'Cinematographic', es: 'Cinematográfico' },
    description: {
      en: 'Dramatic lighting, curated framing, and expressive emotional delivery.',
      es: 'Iluminación dramática, encuadres cuidados y entrega expresiva.',
    },
    isPaidOnly: true,
  },
  {
    id: 'storytelling_and_narrative',
    basePreset: 'storytelling',
    badge: { en: 'Plan+', es: 'Plan+' },
    label: {
      en: 'Storytelling & Narrative',
      es: 'Narrativa e Historias',
    },
    description: {
      en: 'Setup, rising tension, and resolution with character and scene continuity.',
      es: 'Planteamiento, clímax y cierre con continuidad de escena y tono.',
    },
    isPaidOnly: true,
  },
  {
    id: 'animation_and_entertainment',
    basePreset: 'animated_entertainment',
    badge: { en: 'Plan+', es: 'Plan+' },
    label: {
      en: 'Animation & Entertainment',
      es: 'Animación y Entretenimiento',
    },
    description: {
      en: 'Stylized worlds, expressive staging, and dynamic motion rhythm.',
      es: 'Estilos ilustrados y animados con movimiento dinámico.',
    },
    isPaidOnly: true,
  },
  {
    id: 'social_and_viral',
    basePreset: 'viral_social',
    badge: { en: 'Plan+', es: 'Plan+' },
    label: { en: 'Social & Viral', es: 'Redes y Viral' },
    description: {
      en: 'Fast retention, punchy delivery, and high-energy short-form cadence.',
      es: 'Ritmo ágil, apertura directa y dinamismo para formato corto.',
    },
    isPaidOnly: true,
  },
  {
    id: 'motivational_and_inspirational',
    basePreset: 'motivational',
    badge: { en: 'Plan+', es: 'Plan+' },
    label: {
      en: 'Motivational & Inspirational',
      es: 'Motivacional e Inspirador',
    },
    description: {
      en: 'Uplifting arc, memorable lines, and progressive emotional momentum.',
      es: 'Arco inspirador, frases clave y avance progresivo en el tono.',
    },
    isPaidOnly: true,
  },
  {
    id: 'technology_and_futuristic',
    basePreset: 'tech_futuristic',
    badge: { en: 'Plan+', es: 'Plan+' },
    label: {
      en: 'Technology & Futuristic',
      es: 'Tecnología y Futuro',
    },
    description: {
      en: 'Modern technical clarity, digital aesthetics, and forward-looking energy.',
      es: 'Claridad técnica moderna, estética digital y enfoque innovador.',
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
    freeTrialInitialCredits: 50,
    videoCreditCost: 30,
    minCreditsToGenerate: 30,
  },
  plans: {
    free_trial: {
      tier: 'free_trial',
      label: { en: 'Free Trial', es: 'Prueba Gratuita' },
      allowedDurationsSec: [30],
      defaultDurationSec: 30,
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
      presets: {
        mode: 'allowlist',
        allowed: ['default', 'educational', 'minimalist'],
        locked: [],
      },
      defaultPresetId: 'educational',
      styleFormats: {
        mode: 'allowlist',
        allowed: ['realistic', 'cartoon_2d', 'minimalist_flat'],
        locked: [],
      },
      defaultStyleFormatId: 'minimalist_flat',
      allowedAspectRatios: ['9:16'],
      defaultAspectRatio: '9:16',
      allowedResolutions: ['720p'],
      defaultResolution: '720p',
      allowedModes: ['idea'],
      allowCustomScript: false,
      allowedNarrationModes: ['hook_and_cta', 'continuous'],
      defaultNarrationMode: 'hook_and_cta',
      allowCustomNarrationHooks: false,
      maxCustomHookLength: 0,
      allowProVoices: false,
      allowSubtitles: true,
      subtitleMode: 'static',
      watermarkRequired: true,
      initialCredits: 50,
      videoCreditCost: 30,
      minCreditsToGenerate: 30,
    },
    pay_per_video: {
      tier: 'pay_per_video',
      label: { en: 'Pay Per Video', es: 'Pago por Video' },
      allowedDurationsSec: [30, 60, 90],
      defaultDurationSec: 60,
      categories: { mode: 'all', locked: [] },
      defaultCategoryId: 'educational_and_explanatory',
      variantsDisabled: true,
      variants: { mode: 'allowlist', allowed: [], locked: [] },
      presets: { mode: 'all', locked: [] },
      defaultPresetId: 'educational',
      styleFormats: { mode: 'all', locked: [] },
      defaultStyleFormatId: 'minimalist_flat',
      allowedAspectRatios: ['9:16', '1:1', '16:9'],
      defaultAspectRatio: '9:16',
      allowedResolutions: ['720p', '1080p'],
      defaultResolution: '1080p',
      allowedModes: ['idea', 'custom_script'],
      allowCustomScript: true,
      allowedNarrationModes: ['hook_and_cta', 'continuous', 'custom'],
      defaultNarrationMode: 'hook_and_cta',
      allowCustomNarrationHooks: true,
      maxCustomHookLength: 150,
      allowProVoices: true,
      allowSubtitles: true,
      subtitleMode: 'preset_styled',
      watermarkRequired: false,
      initialCredits: 0,
      videoCreditCost: 30,
      minCreditsToGenerate: 30,
    },
    pro: {
      tier: 'pro',
      label: { en: 'Pro', es: 'Pro' },
      allowedDurationsSec: [30, 60, 90],
      defaultDurationSec: 60,
      categories: { mode: 'all', locked: [] },
      defaultCategoryId: 'educational_and_explanatory',
      variantsDisabled: true,
      variants: { mode: 'allowlist', allowed: [], locked: [] },
      presets: { mode: 'all', locked: [] },
      defaultPresetId: 'cinematic',
      styleFormats: { mode: 'all', locked: [] },
      defaultStyleFormatId: 'realistic',
      allowedAspectRatios: ['9:16', '1:1', '16:9'],
      defaultAspectRatio: '9:16',
      allowedResolutions: ['720p', '1080p'],
      defaultResolution: '1080p',
      allowedModes: ['idea', 'custom_script'],
      allowCustomScript: true,
      allowedNarrationModes: ['hook_and_cta', 'continuous', 'custom'],
      defaultNarrationMode: 'hook_and_cta',
      allowCustomNarrationHooks: true,
      maxCustomHookLength: 220,
      allowProVoices: true,
      allowSubtitles: true,
      subtitleMode: 'preset_styled',
      watermarkRequired: false,
      initialCredits: 0,
      videoCreditCost: 30,
      minCreditsToGenerate: 30,
    },
    unlimited: {
      tier: 'unlimited',
      label: { en: 'Unlimited', es: 'Ilimitado' },
      allowedDurationsSec: [30, 60, 90],
      defaultDurationSec: 90,
      categories: { mode: 'all', locked: [] },
      defaultCategoryId: 'educational_and_explanatory',
      variantsDisabled: true,
      variants: { mode: 'allowlist', allowed: [], locked: [] },
      presets: { mode: 'all', locked: [] },
      defaultPresetId: 'cinematic',
      styleFormats: { mode: 'all', locked: [] },
      defaultStyleFormatId: 'realistic',
      allowedAspectRatios: ['9:16', '1:1', '16:9'],
      defaultAspectRatio: '9:16',
      allowedResolutions: ['720p', '1080p'],
      defaultResolution: '1080p',
      allowedModes: ['idea', 'custom_script'],
      allowCustomScript: true,
      allowedNarrationModes: ['hook_and_cta', 'continuous', 'custom'],
      defaultNarrationMode: 'hook_and_cta',
      allowCustomNarrationHooks: true,
      maxCustomHookLength: 220,
      allowProVoices: true,
      allowSubtitles: true,
      subtitleMode: 'preset_styled',
      watermarkRequired: false,
      initialCredits: 0,
      videoCreditCost: 0,
      minCreditsToGenerate: 0,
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
