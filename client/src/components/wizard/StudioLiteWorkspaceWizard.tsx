import { isProductionLanguage, type ProductionLanguage } from "../../types/common";
import { getTranslations } from "../../i18n";
import { getAuthError, getCatalogText } from '../../i18n';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useAuth } from "../../context/AuthContext";
import { useTranslation } from "../../hooks/useTranslations";
import { TermsModal, type LegalDocType } from "../terms-modal/TermsModal";
import WizardContainer from "./WizardContainer";
import { getStudioLiteWizardPresentation, type WizardStepNumber } from "./studioLiteWizardPresentation";
import WizardProcessingStep from "./WizardProcessingStep";
import WizardStep1, { type WizardStep1ErrorField } from "./WizardStep1";
import WizardStep2 from "./WizardStep2";
import studioLiteVisualFormats from "../../../../server/config/studioLiteVisualFormats.json";
import WizardStep3, { MEDIA_MODE_OPTIONS, type CatalogMediaModeOption } from "./WizardStep3";
import { STUDIO_LITE_PLANS } from "../../config/plans";
import { isStudioLiteSubtitleAvailable } from "../../config/subtitleStyles";
import WizardStep4, { type CatalogMusicOption, type MusicCatalogState } from "./WizardStep4";
import WizardStep5, { type WizardStep5ErrorField } from "./WizardStep5";
import {
  PRESET_CATEGORY_ITEMS,
  PRESET_VARIANT_ITEMS,
  getPlanWizardPolicy,
  getOptionAccessState,
  normalizePlanTier,
  getWizardMediaModeIssue,
  type AllowedDurationSec,
  type PlanWizardPolicy,
  type PlanTier,
  type PresetCategoryDefinition,
  type PresetVariantDefinition,
  type ResolutionOption,
  type WizardInputMode,
} from "./wizardPlanConfig";
import {
  clearWizardStorage,
  createInitialWizardState,
  loadWizardState,
  normalizeWizardMusicKey,
  saveWizardState,
  type PersistedWizardState,
  type StudioLiteDraft,
  type WizardAspectRatio,
} from "./wizardStorage";
import styles from "./StudioLiteWorkspaceWizard.module.css";

const API_BASE_URL = import.meta.env?.VITE_API_URL || "http://localhost:3030";

const PIPELINE_ENDPOINT =
  import.meta.env?.VITE_PIPELINE_ENDPOINT ||
  "/api/pipeline/generate-video-project";

const USE_MOCK_MOTION =
  String(import.meta.env?.VITE_USE_MOCK_MOTION || "").toLowerCase() === "true";

const MOCK_MOTION_VIDEO_URL = "/videos/ann_frank_motion.mp4";

interface StudioLiteWorkspaceWizardProps {
  initialPrompt?: string;
  onInsufficientCredits?: (remaining: number) => void;
  onRequireAuth?: (draft: StudioLiteDraft, sessionExpired?: boolean) => void;
  onGenerationCompleted?: (result: {
    jobId?: string;
    videoUrl?: string;
    title: string;
    prompt: string;
    presetId: string;
    styleFormatId: string;
    aspectRatio: string;
    resolution: string;
    durationSec: number;
    voice: string;
    subtitlesEnabled?: boolean;
    subtitleStyle?: string;
    creditsRemaining?: number;
  }) => void;
  onBackToDashboard?: () => void;
}

export interface PresetOptionItem {
  id: string;
  badge: { en: string; es: string };
  label: { en: string; es: string };
  description: { en: string; es: string };
  isPaidOnly?: boolean;
  trending?: boolean;
  isNew?: boolean;
  availableForPlan?: boolean;
}

export interface VisualFormatItem {
  id: string;
  badge: { en: string; es: string };
  label: { en: string; es: string };
  description: { en: string; es: string };
  isPaidOnly?: boolean;
  trending?: boolean;
  isNew?: boolean;
  availableForPlan?: boolean;
}

export interface VoiceOptionItem {
  id: string;
  voiceId: string;
  voiceName: string;
  language: ProductionLanguage;
  profile: string;
  tier: "free" | "pro";
  label: { en: string; es: string };
  trending?: boolean;
  isNew?: boolean;
  availableForPlan?: boolean;
}

export interface CatalogCategoryDef extends PresetCategoryDefinition {
  trending?: boolean;
  isNew?: boolean;
  availableForPlan?: boolean;
  subPresets?: string[];
}

export interface CatalogVariantDef extends PresetVariantDefinition {
  trending?: boolean;
  isNew?: boolean;
  availableForPlan?: boolean;
}

const PRESET_LOCALIZED_TEXT: Record<
  string,
  {
    label: { en: string; es: string };
    description: { en: string; es: string };
  }
> = {
  default: {
    label: { en: getTranslations('en').uiText.studioLiteWorkspaceWizard.default, es: getTranslations('es').uiText.studioLiteWorkspaceWizard.default },
    description: {
      en: getTranslations('en').uiText.studioLiteWorkspaceWizard.balancedClearAndEngagingPacingWithNatural,
      es: getTranslations('es').uiText.studioLiteWorkspaceWizard.balancedClearAndEngagingPacingWithNatural,
    },
  },
  cinematic: {
    label: { en: getTranslations('en').uiText.studioLiteWorkspaceWizard.cinematic, es: getTranslations('es').uiText.studioLiteWorkspaceWizard.cinematic },
    description: {
      en: getTranslations('en').uiText.studioLiteWorkspaceWizard.dramaticEvocativeStorytellingWithCinemaLightingAnd,
      es: getTranslations('es').uiText.studioLiteWorkspaceWizard.dramaticEvocativeStorytellingWithCinemaLightingAnd,
    },
  },
  educational: {
    label: {
      en: getTranslations('en').uiText.studioLiteWorkspaceWizard.educationalExplanatory,
      es: getTranslations('es').uiText.studioLiteWorkspaceWizard.educationalExplanatory,
    },
    description: {
      en: getTranslations('en').uiText.studioLiteWorkspaceWizard.clearStructuredExplanationsDesignedForEasyLearning,
      es: getTranslations('es').uiText.studioLiteWorkspaceWizard.clearStructuredExplanationsDesignedForEasyLearning,
    },
  },
  storytelling: {
    label: { en: getTranslations('en').uiText.studioLiteWorkspaceWizard.storytellingNarrative, es: getTranslations('es').uiText.studioLiteWorkspaceWizard.storytellingNarrative },
    description: {
      en: getTranslations('en').uiText.studioLiteWorkspaceWizard.narrativeArcWithSetupRisingTensionAnd,
      es: getTranslations('es').uiText.studioLiteWorkspaceWizard.narrativeArcWithSetupRisingTensionAnd,
    },
  },
  animated_entertainment: {
    label: {
      en: getTranslations('en').uiText.studioLiteWorkspaceWizard.animationEntertainment,
      es: getTranslations('es').uiText.studioLiteWorkspaceWizard.animationEntertainment,
    },
    description: {
      en: getTranslations('en').uiText.studioLiteWorkspaceWizard.expressiveLivelyCharacterDrivenVisualStorytelling,
      es: getTranslations('es').uiText.studioLiteWorkspaceWizard.expressiveLivelyCharacterDrivenVisualStorytelling,
    },
  },
  viral_social: {
    label: {
      en: getTranslations('en').uiText.studioLiteWorkspaceWizard.socialViral,
      es: getTranslations('es').uiText.studioLiteWorkspaceWizard.socialViral,
    },
    description: {
      en: getTranslations('en').uiText.studioLiteWorkspaceWizard.punchyFastPacedHooksBuiltForShort,
      es: getTranslations('es').uiText.studioLiteWorkspaceWizard.punchyFastPacedHooksBuiltForShort,
    },
  },
  motivational: {
    label: {
      en: getTranslations('en').uiText.studioLiteWorkspaceWizard.motivationalInspirational,
      es: getTranslations('es').uiText.studioLiteWorkspaceWizard.motivationalInspirational,
    },
    description: {
      en: getTranslations('en').uiText.studioLiteWorkspaceWizard.upliftingEmotionalMomentumWithAspirationalImagery,
      es: getTranslations('es').uiText.studioLiteWorkspaceWizard.upliftingEmotionalMomentumWithAspirationalImagery,
    },
  },
  tech_futuristic: {
    label: {
      en: getTranslations('en').uiText.studioLiteWorkspaceWizard.technologyFuturistic,
      es: getTranslations('es').uiText.studioLiteWorkspaceWizard.technologyFuturistic,
    },
    description: {
      en: getTranslations('en').uiText.studioLiteWorkspaceWizard.sharpForwardLookingVisualsForAiScience,
      es: getTranslations('es').uiText.studioLiteWorkspaceWizard.sharpForwardLookingVisualsForAiScience,
    },
  },
  travel_nature: {
    label: {
      en: getTranslations('en').uiText.studioLiteWorkspaceWizard.travelNatureExperiences,
      es: getTranslations('es').uiText.studioLiteWorkspaceWizard.travelNatureExperiences,
    },
    description: {
      en: getTranslations('en').uiText.studioLiteWorkspaceWizard.immersiveLandscapesJourneysAndObservationalDocumentaryPacing,
      es: getTranslations('es').uiText.studioLiteWorkspaceWizard.immersiveLandscapesJourneysAndObservationalDocumentaryPacing,
    },
  },
  corporate_pro: {
    label: {
      en: getTranslations('en').uiText.studioLiteWorkspaceWizard.corporateProfessional,
      es: getTranslations('es').uiText.studioLiteWorkspaceWizard.corporateProfessional,
    },
    description: {
      en: getTranslations('en').uiText.studioLiteWorkspaceWizard.formalStructuredCrediblePresentationForBrandsAnd,
      es: getTranslations('es').uiText.studioLiteWorkspaceWizard.formalStructuredCrediblePresentationForBrandsAnd,
    },
  },
  horror_mystery: {
    label: { en: getTranslations('en').uiText.studioLiteWorkspaceWizard.horrorMystery, es: getTranslations('es').uiText.studioLiteWorkspaceWizard.horrorMystery },
    description: {
      en: getTranslations('en').uiText.studioLiteWorkspaceWizard.eerieSuspensefulPacingWithMoodyShadowsAnd,
      es: getTranslations('es').uiText.studioLiteWorkspaceWizard.eerieSuspensefulPacingWithMoodyShadowsAnd,
    },
  },
  humor_comedy: {
    label: { en: getTranslations('en').uiText.studioLiteWorkspaceWizard.humorComedy, es: getTranslations('es').uiText.studioLiteWorkspaceWizard.humorComedy },
    description: {
      en: getTranslations('en').uiText.studioLiteWorkspaceWizard.lightheartedWittyPlayfulDeliveryWithSnappyTiming,
      es: getTranslations('es').uiText.studioLiteWorkspaceWizard.lightheartedWittyPlayfulDeliveryWithSnappyTiming,
    },
  },
  biographies: {
    label: {
      en: getTranslations('en').uiText.studioLiteWorkspaceWizard.biographiesPersonalHistory,
      es: getTranslations('es').uiText.studioLiteWorkspaceWizard.biographiesPersonalHistory,
    },
    description: {
      en: getTranslations('en').uiText.studioLiteWorkspaceWizard.reflectiveChronologicalLifeStoriesAndDefiningTurning,
      es: getTranslations('es').uiText.studioLiteWorkspaceWizard.reflectiveChronologicalLifeStoriesAndDefiningTurning,
    },
  },
  finance_business: {
    label: { en: getTranslations('en').uiText.studioLiteWorkspaceWizard.financeBusiness, es: getTranslations('es').uiText.studioLiteWorkspaceWizard.financeBusiness },
    description: {
      en: getTranslations('en').uiText.studioLiteWorkspaceWizard.pragmaticAnalyticalBreakdownsOfMarketsMoneyAnd,
      es: getTranslations('es').uiText.studioLiteWorkspaceWizard.pragmaticAnalyticalBreakdownsOfMarketsMoneyAnd,
    },
  },
  how_to_tutorials: {
    label: {
      en: getTranslations('en').uiText.studioLiteWorkspaceWizard.howToTutorials,
      es: getTranslations('es').uiText.studioLiteWorkspaceWizard.howToTutorials,
    },
    description: {
      en: getTranslations('en').uiText.studioLiteWorkspaceWizard.howToTutorialsDescription,
      es: getTranslations('es').uiText.studioLiteWorkspaceWizard.howToTutorialsDescription,
    },
  },
  documentary_informative: {
    label: {
      en: getTranslations('en').uiText.studioLiteWorkspaceWizard.documentaryInformative,
      es: getTranslations('es').uiText.studioLiteWorkspaceWizard.documentaryInformative,
    },
    description: {
      en: getTranslations('en').uiText.studioLiteWorkspaceWizard.documentaryInformativeDescription,
      es: getTranslations('es').uiText.studioLiteWorkspaceWizard.documentaryInformativeDescription,
    },
  },
  marketing_promotional: {
    label: {
      en: getTranslations('en').uiText.studioLiteWorkspaceWizard.marketingPromotional,
      es: getTranslations('es').uiText.studioLiteWorkspaceWizard.marketingPromotional,
    },
    description: {
      en: getTranslations('en').uiText.studioLiteWorkspaceWizard.marketingPromotionalDescription,
      es: getTranslations('es').uiText.studioLiteWorkspaceWizard.marketingPromotionalDescription,
    },
  },
  reviews_comparisons: {
    label: { en: getTranslations('en').uiText.studioLiteWorkspaceWizard.reviewsComparisons, es: getTranslations('es').uiText.studioLiteWorkspaceWizard.reviewsComparisons },
    description: {
      en: getTranslations('en').uiText.studioLiteWorkspaceWizard.candidStructuredVerdictsAndSideBySide,
      es: getTranslations('es').uiText.studioLiteWorkspaceWizard.candidStructuredVerdictsAndSideBySide,
    },
  },
  minimalist: {
    label: { en: getTranslations('en').uiText.studioLiteWorkspaceWizard.minimalist, es: getTranslations('es').uiText.studioLiteWorkspaceWizard.minimalist },
    description: {
      en: getTranslations('en').uiText.studioLiteWorkspaceWizard.calmConciseIntentionalPacingWithCleanVisual,
      es: getTranslations('es').uiText.studioLiteWorkspaceWizard.calmConciseIntentionalPacingWithCleanVisual,
    },
  },
};


type DraftWithOptions = StudioLiteDraft & {
  subtitlesEnabled?: boolean;
  subtitleStyle?: string;
  resolution?: ResolutionOption;
};

interface RemoteCatalogState {
  plan?: PlanTier;
  categories?: CatalogCategoryDef[];
  variants?: CatalogVariantDef[];
  formats?: VisualFormatItem[];
  voices?: VoiceOptionItem[];
  voiceLanguage?: ProductionLanguage;
  presets?: PresetOptionItem[];
  mediaModes?: Record<string, Pick<CatalogMediaModeOption, 'availableForPlan' | 'operationallyAvailable'>>;
  defaults?: {
    preset?: string;
    presetVariant?: string | null;
    visualStyle?: string;
    mediaMode?: string;
    aspectRatio?: WizardAspectRatio;
    resolution?: ResolutionOption;
    durationSeconds?: number;
    allowedDurationsSec?: AllowedDurationSec[];
    allowedAspectRatios?: WizardAspectRatio[];
    allowedResolutions?: ResolutionOption[];
    musicSelection?: string;
  };
}

function musicSelectionIssue(value: unknown, catalog: MusicCatalogState) {
  const key = normalizeWizardMusicKey(value);
  if (key === "none") return null;
  if (catalog.status !== "confirmed") return catalog.status;
  const available = key === "auto_mix"
    ? catalog.recommendationAvailable : catalog.tracks.some(track => track.id === key);
  return available ? null : "chooseAvailable";
}

function narrationSelectionIssue(draft: StudioLiteDraft, policy: PlanWizardPolicy) {
  const { narrationMode, customNarrationHook, customOutroCta } = draft;
  if (!["hook_and_cta", "continuous", "custom"].includes(narrationMode)) return "invalid";
  if (!policy.allowedNarrationModes.some(mode => mode === narrationMode)) return "planUnavailable";
  if (narrationMode !== "custom") return null;
  if (!policy.allowCustomNarrationHooks) return "planUnavailable";
  const hook = customNarrationHook.trim();
  const cta = customOutroCta.trim();
  if (!hook && !cta) return "requireOne";
  if (hook.length > policy.maxCustomHookLength) return "hookTooLong";
  if (cta.length > policy.maxCustomHookLength) return "ctaTooLong";
  return null;
}

function isPresetAvailable(presetId: string, plan: PlanTier, catalog: RemoteCatalogState | null) {
  return catalog?.plan === plan && catalog.presets?.some(
    (preset) => preset.id === presetId && (preset.availableForPlan ?? !preset.isPaidOnly)
  );
}

function resolveWizardPolicy(plan: PlanTier, catalog?: RemoteCatalogState | null): PlanWizardPolicy {
  const policy = getPlanWizardPolicy(plan);
  const defaults = catalog?.plan === plan ? catalog.defaults : undefined;
  if (!defaults) return policy;

  // A catalog can narrow the bundled fallback while a deployment is rolling out.
  const narrow = <T,>(bundled: T[], remote: T[] | undefined) =>
    Array.isArray(remote) ? bundled.filter((item) => remote.includes(item)) : bundled;
  const durations = narrow(policy.allowedDurationsSec, defaults.allowedDurationsSec);
  const aspectRatios = narrow(policy.allowedAspectRatios, defaults.allowedAspectRatios);
  const resolutions = narrow(policy.allowedResolutions, defaults.allowedResolutions);
  return {
    ...policy,
    allowedDurationsSec: durations,
    defaultDurationSec: durations.find((item) => item === defaults.durationSeconds) ?? durations[0] ?? policy.defaultDurationSec,
    allowedAspectRatios: aspectRatios,
    defaultAspectRatio: aspectRatios.find((item) => item === defaults.aspectRatio) ?? aspectRatios[0] ?? policy.defaultAspectRatio,
    allowedResolutions: resolutions,
    defaultResolution: resolutions.find((item) => item === defaults.resolution) ?? resolutions[0] ?? policy.defaultResolution
  };
}

function buildMusicPayloadFromKey(rawMusicKey?: string) {
  const normalizedKey = normalizeWizardMusicKey(rawMusicKey);

  if (normalizedKey === "none") {
    return {
      musicKey: "none",
      music: { enabled: false, mode: "none", trackKey: null },
      settingsMusic: { enabled: false, mode: "none", trackKey: null },
      musicConfig: { enabled: false },
    };
  }

  if (normalizedKey === "auto_mix") {
    return {
      musicKey: "auto_mix",
      music: { enabled: true, mode: "auto_mix", trackKey: null },
      settingsMusic: { enabled: true, mode: "auto_mix", trackKey: null },
      musicConfig: { enabled: true },
    };
  }

  return {
    musicKey: normalizedKey,
    music: { enabled: true, mode: "track", trackKey: normalizedKey },
    settingsMusic: { enabled: true, mode: "track", trackKey: normalizedKey },
    musicConfig: { enabled: true, track: normalizedKey },
  };
}

function dedupeById<T extends { id: string }>(items: T[]): T[] {
  const seen = new Set<string>();
  const result: T[] = [];
  for (const item of items) {
    if (!item?.id || seen.has(item.id)) continue;
    seen.add(item.id);
    result.push(item);
  }
  return result;
}

function isPolicyListAllowed(policyRule: unknown, itemId: string): boolean {
  if (Array.isArray(policyRule)) {
    return policyRule.includes(itemId);
  }
  if (policyRule && typeof policyRule === "object") {
    const ruleObj = policyRule as {
      allowed?: unknown;
      enabled?: unknown;
      locked?: unknown;
      [key: string]: unknown;
    };
    if (Array.isArray(ruleObj.locked) && ruleObj.locked.includes(itemId)) {
      return false;
    }
    if (Array.isArray(ruleObj.allowed)) {
      return ruleObj.allowed.includes(itemId);
    }
    if (Array.isArray(ruleObj.enabled)) {
      return ruleObj.enabled.includes(itemId);
    }
    if (typeof ruleObj[itemId] === "boolean") {
      return Boolean(ruleObj[itemId]);
    }
  }
  return true;
}

function isCategoryEnabledForCatalog(
  cat: CatalogCategoryDef,
  policyCategories: unknown,
  hasRemoteCategories: boolean
): boolean {
  if (typeof cat.availableForPlan === "boolean") {
    return cat.availableForPlan;
  }
  if (hasRemoteCategories) {
    return !cat.isPaidOnly;
  }
  return isPolicyListAllowed(policyCategories, cat.id);
}

const publicVisualFormats = new Set(Object.values(studioLiteVisualFormats.families).flat());

function getStudioLiteVisualFormatText(language: "en" | "es", key: string, fallbackLabel: string) {
  const localized = studioLiteVisualFormats.presentation[language];
  if (Object.hasOwn(localized, key)) return localized[key as keyof typeof localized];
  return {
    label: getCatalogText(language, "visualFormats", key, fallbackLabel),
    description: getCatalogText(language, "visualFormatDescriptions", key, ""),
  };
}

function getVisualFormatError(draft: StudioLiteDraft, plan: PlanTier, catalog: RemoteCatalogState | null) {
  if (draft.visualFormatId === "3d_render" && !draft.visualFormatConfirmed) {
    return "confirmSaved3dRender";
  }
  const format = catalog?.plan === plan && catalog.formats?.find(({ id }) => id === draft.visualFormatId);
  if (!format || format.availableForPlan !== true ||
      !getOptionAccessState(getPlanWizardPolicy(plan).styleFormats, format.id).enabled) {
    return "chooseAvailableVisualFormat";
  }
  return null;
}

function sanitizeDraftForPolicy(
  draft: DraftWithOptions,
  planTier: PlanTier,
  catalogOverride?: RemoteCatalogState | null
): DraftWithOptions {
  const policy = resolveWizardPolicy(planTier, catalogOverride);
  const hasRemoteCategories = Boolean(catalogOverride?.categories?.length);

  const categoryList: CatalogCategoryDef[] = hasRemoteCategories
    ? dedupeById(catalogOverride!.categories!)
    : PRESET_CATEGORY_ITEMS;
  const requestedScriptMode =
    draft.mode === "custom_script" || (draft.mode as string) === "script";
  const nextMode: WizardInputMode = requestedScriptMode ? "custom_script" : "idea";

  const defaultCatCandidate =
    categoryList.find((c) => c.id === policy.defaultCategoryId) ||
    categoryList.find((c) =>
      isCategoryEnabledForCatalog(c, policy.categories, hasRemoteCategories)
    ) ||
    categoryList[0];

  const matchedCategory = categoryList.find((c) => c.id === draft.categoryId);
  const categoryEnabled = matchedCategory
    ? isCategoryEnabledForCatalog(
        matchedCategory,
        policy.categories,
        hasRemoteCategories
      )
    : false;
  const nextCategoryId = categoryEnabled
    ? matchedCategory!.id
    : defaultCatCandidate?.id || policy.defaultCategoryId;
  const activeCategoryDef =
    categoryList.find((c) => c.id === nextCategoryId) || defaultCatCandidate;

  // Retain saved identifiers until the user explicitly replaces an unavailable preset.
  const nextPresetId = draft.presetId || activeCategoryDef?.basePreset || policy.defaultPresetId;

  const nextAspectRatio: WizardAspectRatio =
    policy.allowedAspectRatios.includes(draft.aspectRatio)
      ? draft.aspectRatio
      : policy.defaultAspectRatio;

  const nextDurationSec: AllowedDurationSec =
    policy.allowedDurationsSec.includes(draft.durationSec as AllowedDurationSec)
      ? (draft.durationSec as AllowedDurationSec)
      : policy.defaultDurationSec;

  const nextResolution: ResolutionOption =
    draft.resolution && policy.allowedResolutions.includes(draft.resolution)
      ? draft.resolution
      : policy.defaultResolution;

  const subtitlesEnabled =
    typeof draft.subtitlesEnabled === "boolean"
      ? draft.subtitlesEnabled
      : policy.allowSubtitles;

  const subtitleStyle = typeof draft.subtitleStyle === "string" ? draft.subtitleStyle :
    draft.subtitleStyle == null ? "auto" : "";

  const mediaMode = draft.mediaMode ?? STUDIO_LITE_PLANS[planTier].defaultMediaMode;

  const musicKey = normalizeWizardMusicKey(draft.musicKey);

  return {
    ...draft,
    mode: nextMode,
    categoryId: nextCategoryId,
    presetVariant: null,
    presetId: nextPresetId,
    aspectRatio: nextAspectRatio,
    durationSec: nextDurationSec,
    resolution: nextResolution,
    subtitlesEnabled,
    subtitleStyle,
    mediaMode,
    musicKey,
  };
}

function StudioLiteWorkspaceWizard({
  initialPrompt = "",
  onInsufficientCredits,
  onRequireAuth,
  onGenerationCompleted,
  onBackToDashboard,
}: StudioLiteWorkspaceWizardProps) {
  const { language, t } = useTranslation();
  const wizardCopy = t.uiText.wizardContainer;
  const wizardPresentation = useMemo(() => getStudioLiteWizardPresentation(wizardCopy), [wizardCopy]);
  const { isAuthenticated, isSessionChecking, planTier, user, clearSession } = useAuth();
  const lang = language;
  const normalizedPlan = normalizePlanTier(planTier);
  const [remoteCatalog, setRemoteCatalog] = useState<RemoteCatalogState | null>(null);
  const [musicRequest, setMusicRequest] = useState<{ key: string; catalog: MusicCatalogState } | null>(null);
  const planPolicy = useMemo(
    () => resolveWizardPolicy(normalizedPlan, remoteCatalog),
    [normalizedPlan, remoteCatalog]
  );

  const activeCategories: CatalogCategoryDef[] = remoteCatalog?.categories
    ?.length
    ? dedupeById(remoteCatalog.categories)
    : PRESET_CATEGORY_ITEMS;

  const activeVariants: CatalogVariantDef[] = PRESET_VARIANT_ITEMS;

  const activeFormats: VisualFormatItem[] = remoteCatalog?.formats?.length
    ? dedupeById(remoteCatalog.formats)
    : [];

  const activePresets: PresetOptionItem[] = remoteCatalog?.presets?.length
    ? dedupeById(remoteCatalog.presets)
    : [];

  const [wizardState, setWizardState] = useState<PersistedWizardState>(() => {
    const stored = loadWizardState(initialPrompt);
    const savedVoiceLang = /^(en|es)_voice_[1-8]$/.exec(stored.draft.voice)?.[1];
    const initialLanguage = isProductionLanguage(savedVoiceLang) ? savedVoiceLang : language === "es" ? "es" : "en";
    return { ...stored, draft: { ...stored.draft, contentLanguage: stored.draft.contentLanguage ?? initialLanguage } };
  });
  const contentLanguage = wizardState.draft.contentLanguage ?? "en";
  const activeVoices = remoteCatalog?.plan === normalizedPlan && remoteCatalog.voiceLanguage === contentLanguage
    ? remoteCatalog.voices ?? [] : [];
  const selectedVoice = activeVoices.find(item =>
    item.id === wizardState.draft.voice || item.voiceId === wizardState.draft.voice
  );

  const activePresetForCatalog = wizardState.draft.presetId || "default";
  const musicContextKey = JSON.stringify([normalizedPlan, activePresetForCatalog, contentLanguage]);
  const musicCatalog: MusicCatalogState = musicRequest?.key === musicContextKey ? musicRequest.catalog
    : { status: musicRequest ? "catalogStale" : "catalogLoading" };
  const currentMusic = useRef({ key: musicContextKey, catalog: musicCatalog });
  const currentPlanPolicy = useRef(planPolicy);
  useLayoutEffect(() => {
    currentMusic.current = { key: musicContextKey, catalog: musicCatalog };
    currentPlanPolicy.current = planPolicy;
  }, [musicContextKey, musicCatalog, planPolicy]);
  const checkCurrentMusicSelection = useCallback((value: unknown) => {
    const latest = currentMusic.current;
    return musicSelectionIssue(value,
      latest.key === musicContextKey ? latest.catalog : { status: "catalogStale" });
  }, [musicContextKey]);

  const [validationError, setValidationError] = useState<string>("");
  const [validationCode, setValidationCode] = useState<string>();
  const [validationAlertKey, setValidationAlertKey] = useState<number>(0);
  const [step1ErrorField, setStep1ErrorField] =
    useState<WizardStep1ErrorField>(null);
  const [step5ErrorField, setStep5ErrorField] =
    useState<WizardStep5ErrorField>(null);
  const [fieldErrorNonce, setFieldErrorNonce] = useState<number>(0);
  const submitting = useRef(false);
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [resetNonce, setResetNonce] = useState<number>(0);
  const [acceptedTerms, setAcceptedTerms] = useState<boolean>(false);
  const [showTermsError, setShowTermsError] = useState<boolean>(false);
  const [acceptedAiDisclaimer, setAcceptedAiDisclaimer] =
    useState<boolean>(false);
  const [showAiDisclaimerError, setShowAiDisclaimerError] =
    useState<boolean>(false);
  const [termsModalType, setTermsModalType] = useState<LegalDocType>("terms");
  const [isTermsModalOpen, setIsTermsModalOpen] = useState<boolean>(false);

  const triggerValidationAlert = useCallback(
    (
      message: string,
      options?: {
        code?: string;
        step1Field?: WizardStep1ErrorField;
        step5Field?: WizardStep5ErrorField;
      }
    ) => {
      setValidationError(message);
      setValidationCode(options?.code);
      setValidationAlertKey((k) => k + 1);
      if (options?.step1Field) {
        setStep1ErrorField(options.step1Field);
      }
      if (options?.step5Field) {
        setStep5ErrorField(options.step5Field);
      }
      setFieldErrorNonce((n) => n + 1);
    },
    []
  );

  const clearValidationAlert = useCallback(() => {
    setValidationError("");
    setValidationCode(undefined);
    setStep1ErrorField(null);
    setStep5ErrorField(null);
  }, []);

  useEffect(() => {
    let cancelled = false;
    setMusicRequest(previous => ({
      key: musicContextKey,
      catalog: { status: previous && (previous.key !== musicContextKey || previous.catalog.status === "catalogStale")
        ? "catalogStale" : "catalogLoading" }
    }));

    async function loadBackendCatalog() {
      try {
        const params = new URLSearchParams({
          plan: normalizedPlan,
          language: contentLanguage,
          preset: activePresetForCatalog,
        });
        const res = await fetch(
          `${API_BASE_URL}/api/studio-lite/catalog?${params.toString()}`
        );
        if (!res.ok) throw new Error("Catalog request failed");
        const data = await res.json();
        if (cancelled) return;
        if (data?.success !== true || !data.catalog) throw new Error("Invalid catalog response");

        const catData = data.catalog;
        if (catData.plan !== normalizedPlan || catData.language !== contentLanguage) {
          setMusicRequest({ key: musicContextKey, catalog: { status: "catalogStale" } });
          return;
        }

        const mappedCategories: CatalogCategoryDef[] | undefined =
          Array.isArray(catData.categories)
            ? dedupeById(
                catData.categories.map((c: any) => {
                  const fallbackCat = PRESET_CATEGORY_ITEMS.find(
                    (item) => item.id === c.key
                  );
                  const subPresetsList: string[] = Array.isArray(c.subPresets)
                    ? c.subPresets.filter(Boolean)
                    : [];
                  const presetText = PRESET_LOCALIZED_TEXT[c.basePreset];
                  return {
                    id: c.key,
                    basePreset:
                      c.basePreset || fallbackCat?.basePreset || "default",
                    defaultVariantId: "",
                    badge: fallbackCat?.badge || {
                      en: c.trending ? "Trending" : c.isNew ? "New" : "Catalog",
                      es: c.trending
                        ? "Tendencia"
                        : c.isNew
                        ? "Nuevo"
                        : "Catálogo",
                    },
                    label: {
                      en: fallbackCat?.label.en || presetText?.label.en || c.label || c.key,
                      es: fallbackCat?.label.es || presetText?.label.es || c.label || c.key,
                    },
                    description: {
                      en: fallbackCat?.description.en || presetText?.description.en || "",
                      es: fallbackCat?.description.es || presetText?.description.es || "",
                    },
                    isPaidOnly:
                      typeof c.isPaidOnly === "boolean"
                        ? c.isPaidOnly
                        : fallbackCat?.isPaidOnly,
                    trending: Boolean(c.trending),
                    isNew: Boolean(c.isNew),
                    availableForPlan:
                      typeof c.availableForPlan === "boolean"
                        ? c.availableForPlan
                        : true,
                    subPresets: subPresetsList,
                  };
                })
              )
            : undefined;

        const mappedFormats: VisualFormatItem[] | undefined = Array.isArray(
          catData.visualFormats?.visualStyles
        )
          ? dedupeById(
              catData.visualFormats.visualStyles
                .filter((style: { key: string; family?: string }) =>
                  publicVisualFormats.has(style.key) &&
                  (style.key !== "3d_render" || style.family === "animation_and_3d")
                )
                .map((style: { key: string; label?: string; trending?: boolean; isNew?: boolean; availableForPlan?: boolean }) => {
                  const fallbackLabel = style.label || style.key;
                  const en = getStudioLiteVisualFormatText("en", style.key, fallbackLabel);
                  const es = getStudioLiteVisualFormatText("es", style.key, fallbackLabel);
                  return {
                    id: style.key,
                    badge: {
                      en: style.trending ? "Trending" : style.isNew ? "New" : "Style",
                      es: style.trending ? "Tendencia" : style.isNew ? "Nuevo" : "Estilo",
                    },
                    label: { en: en.label, es: es.label },
                    description: { en: en.description, es: es.description },
                    isPaidOnly: style.availableForPlan === false,
                    trending: Boolean(style.trending),
                    isNew: Boolean(style.isNew),
                    availableForPlan: style.availableForPlan === true,
                  };
                })
            )
          : undefined;

        const mappedVoices: VoiceOptionItem[] | undefined = Array.isArray(
          catData.voices
        )
          ? dedupeById(
              catData.voices.filter((vc: any) =>
                typeof vc?.key === "string" && vc.key &&
                typeof vc.id === "string" && vc.id && vc.language === contentLanguage &&
                (vc.tier === "free" || vc.tier === "pro")
              ).map((vc: any) => ({
                id: vc.key,
                voiceId: vc.id,
                voiceName: vc.voiceName || vc.name || vc.key,
                language: contentLanguage,
                profile: vc.profile || "flexible_dynamic",
                tier: (vc.tier === "pro" ? "pro" : "free") as "free" | "pro",
                label: {
                  en: `${vc.voiceName} · ${vc.key}`,
                  es: `${vc.voiceName} · ${vc.key}`,
                },
                trending: Boolean(vc.trending),
                isNew: Boolean(vc.isNew),
                availableForPlan: vc.availableForPlan === true,
              }))
            )
          : undefined;

        const mappedPresets: PresetOptionItem[] | undefined = Array.isArray(
          catData.presets
        )
          ? dedupeById(
              catData.presets
                .filter((pr: any) => pr?.enabled !== false)
                .map((pr: any) => {
                  const localized = PRESET_LOCALIZED_TEXT[pr.key];
                  const resolvedEnLabel = localized?.label.en || pr.label || pr.key;
                  const resolvedEsLabel = localized?.label.es || pr.label || pr.key;

                  return {
                    id: pr.key,
                    badge: {
                      en: pr.availableForPlan === false ? "Plan+" : "Catalog",
                      es: pr.availableForPlan === false ? "Plan+" : "Catálogo",
                    },
                    label: {
                      en: resolvedEnLabel,
                      es: resolvedEsLabel,
                    },
                    description: {
                      en: localized?.description.en || "",
                      es: localized?.description.es || "",
                    },
                    isPaidOnly:
                      typeof pr.availableForPlan === "boolean"
                        ? !pr.availableForPlan
                        : undefined,
                    trending: Boolean(pr.trending),
                    isNew: Boolean(pr.isNew),
                    availableForPlan:
                      typeof pr.availableForPlan === "boolean"
                        ? pr.availableForPlan
                        : true,
                  };
                })
            )
          : undefined;

        const music = catData.music;
        let receivedMusic: MusicCatalogState = { status: "catalogFailed" };
        if (typeof music?.preset === "string" && music.preset !== activePresetForCatalog) {
          receivedMusic = { status: "catalogStale" };
        } else if (music?.preset === activePresetForCatalog && Array.isArray(music.options) &&
            Number.isInteger(music.manualLimit) && music.manualLimit > 0 &&
            typeof music.recommendationAvailable === "boolean") {
          const tracks: CatalogMusicOption[] = music.options.filter((item: any) =>
            item?.mode === "track" && item.hasAudio === true && item.availableForPlan === true &&
            typeof item.id === "string" && item.id.trim() && typeof item.label === "string"
          ).map((item: any) => ({
            id: item.id,
            label: item.label,
            moods: Array.isArray(item.moods) ? item.moods.filter((mood: unknown) => typeof mood === "string") : [],
            previewUrl: typeof item.previewUrl === "string" &&
              /^\/audio\/music\/(?:[a-z0-9_-]+\/)*[a-z0-9_-]+\.mp3$/i.test(item.previewUrl) ? item.previewUrl : null
          }));
          const autoOffered = music.options.some((item: any) =>
            item?.id === "auto_mix" && item.mode === "auto_mix" && item.availableForPlan === true);
          if (tracks.length <= music.manualLimit && music.recommendationAvailable === (tracks.length > 0) &&
              (!music.recommendationAvailable || autoOffered)) {
            receivedMusic = { status: "confirmed", tracks, manualLimit: music.manualLimit,
              recommendationAvailable: music.recommendationAvailable };
          }
        }
        setMusicRequest({ key: musicContextKey, catalog: receivedMusic });

        setRemoteCatalog({
          plan: normalizedPlan,
          categories: mappedCategories,
          variants: [],
          formats: mappedFormats,
          voices: mappedVoices,
          voiceLanguage: isProductionLanguage(catData.language) ? catData.language : undefined,
          presets: mappedPresets,
          mediaModes: Array.isArray(catData.visualFormats?.mediaModes)
            ? Object.fromEntries(catData.visualFormats.mediaModes.map(
                ({ key, availableForPlan, operationallyAvailable }: {
                  key: string; availableForPlan?: boolean; operationallyAvailable?: boolean;
                }) => [key, { availableForPlan, operationallyAvailable }]
              ))
            : undefined,
          defaults: catData.defaults
            ? { ...catData.defaults, presetVariant: null }
            : undefined,
        });
      } catch {
        if (!cancelled) setMusicRequest({ key: musicContextKey, catalog: { status: "catalogFailed" } });
      }
    }

    void loadBackendCatalog();
    return () => {
      cancelled = true;
    };
  }, [activePresetForCatalog, contentLanguage, musicContextKey, normalizedPlan]);

  const updateDraft = useCallback(
    (updater: (prev: DraftWithOptions) => DraftWithOptions) => {
      setWizardState((prev) => {
        const editedDraft = updater(prev.draft as DraftWithOptions);
        const nextDraft = isSessionChecking ? editedDraft
          : sanitizeDraftForPolicy(editedDraft, normalizedPlan, remoteCatalog);
        const nextState: PersistedWizardState = {
          ...prev,
          draft: nextDraft,
          updatedAt: Date.now(),
        };
        saveWizardState(nextState);
        return nextState;
      });
      clearValidationAlert();
    },
    [clearValidationAlert, isSessionChecking, normalizedPlan, remoteCatalog]
  );

  useEffect(() => {
    setWizardState((prev) => {
      if (isSessionChecking || (prev.pendingGenerateAfterAuth && !isAuthenticated)) return prev;
      const sanitized = sanitizeDraftForPolicy(
        prev.draft as DraftWithOptions,
        normalizedPlan,
        remoteCatalog
      );
      const nextState: PersistedWizardState = {
        ...prev,
        draft: sanitized,
        updatedAt: Date.now(),
      };
      saveWizardState(nextState);
      return nextState;
    });
  }, [isAuthenticated, isSessionChecking, normalizedPlan, remoteCatalog]);

  useEffect(() => {
    if (initialPrompt && initialPrompt.trim().length > 0) {
      updateDraft((prev) => ({
        ...prev,
        prompt: prev.prompt.trim().length > 0 ? prev.prompt : initialPrompt,
      }));
    }
  }, [initialPrompt, updateDraft]);

  const handlePresetSelect = useCallback(
    (presetId: string) => {
      const matchedCategory =
        activeCategories.find((c) => c.basePreset === presetId) ||
        activeCategories.find((c) => c.id === presetId);
      updateDraft((prev) => ({
        ...prev,
        categoryId: matchedCategory?.id || prev.categoryId,
        presetVariant: null,
        presetId,
      }));
    },
    [activeCategories, updateDraft]
  );

  const getMediaModeError = useCallback((mode: string) => {
    const catalogMode = remoteCatalog?.plan === normalizedPlan ? remoteCatalog.mediaModes?.[mode] : undefined;
    const issue = getWizardMediaModeIssue(mode, normalizedPlan, catalogMode);
    if (!issue) return null;
    return issue === "unavailable" && mode === "short_video_clips"
      ? t.auth.MEDIA_MODE_UNAVAILABLE
      : t.uiText.wizardStep3.chooseAvailableMediaMode;
  }, [normalizedPlan, remoteCatalog, t]);

  const startGenerationFlow = useCallback(
    async (draftToRun: DraftWithOptions) => {
      const narrationIssue = narrationSelectionIssue(draftToRun, planPolicy);
      if (narrationIssue) {
        updateDraft(prev => ({ ...prev, currentStep: 2 }));
        triggerValidationAlert(t.uiText.narrationControls[narrationIssue]);
        return;
      }

      const musicIssue = musicSelectionIssue(draftToRun.musicKey, musicCatalog);
      if (musicIssue) {
        updateDraft(prev => ({ ...prev, currentStep: 4 }));
        triggerValidationAlert(t.uiText.musicControls[musicIssue]);
        return;
      }

      if (!isPresetAvailable(draftToRun.presetId, normalizedPlan, remoteCatalog)) {
        updateDraft((prev) => ({ ...prev, currentStep: 2 }));
        triggerValidationAlert(t.wizardContract.chooseAvailableNarrativePreset);
        return;
      }

      const formatError = getVisualFormatError(draftToRun, normalizedPlan, remoteCatalog);
      if (formatError) {
        updateDraft((prev) => ({ ...prev, currentStep: 3 }));
        triggerValidationAlert(t.wizardContract[formatError]);
        return;
      }

      const resolvedMediaMode = draftToRun.mediaMode ?? "";
      const mediaModeError = getMediaModeError(resolvedMediaMode);
      if (mediaModeError) {
        updateDraft((prev) => ({ ...prev, currentStep: 3 }));
        triggerValidationAlert(mediaModeError);
        return;
      }

      const resolvedSubtitleStyle = draftToRun.subtitlesEnabled === false
        ? "none" : draftToRun.subtitleStyle ?? "auto";
      if (!isStudioLiteSubtitleAvailable(resolvedSubtitleStyle, normalizedPlan)) {
        updateDraft(prev => ({ ...prev, currentStep: 4 }));
        triggerValidationAlert(t.uiText.wizardStep3.chooseSubtitleOption);
        return;
      }

      const chosenVoice = activeVoices.find(item =>
        item.id === draftToRun.voice || item.voiceId === draftToRun.voice
      );
      if (!chosenVoice?.availableForPlan || chosenVoice.language !== draftToRun.contentLanguage ||
          (chosenVoice.tier === "pro" && !planPolicy.allowProVoices)) {
        updateDraft(prev => ({ ...prev, currentStep: 4 }));
        triggerValidationAlert(t.uiText.wizardStep4.chooseAvailableVoice);
        return;
      }
      if (draftToRun.mode === "custom_script" && !planPolicy.allowCustomScript) {
        updateDraft(prev => ({ ...prev, currentStep: 1 }));
        triggerValidationAlert(t.uiText.wizardStep4.customScriptPlanUnavailable);
        return;
      }

      const trimmedPrompt = draftToRun.prompt.trim();
      if (!trimmedPrompt) {
        triggerValidationAlert(
          t.wizardContract.ideaOrScriptRequired,
          { step1Field: "prompt" }
        );
        return;
      }

      if (!planPolicy.allowedDurationsSec.some((duration) => duration === draftToRun.durationSec) ||
          !planPolicy.allowedAspectRatios.includes(draftToRun.aspectRatio) ||
          !planPolicy.allowedResolutions.length) {
        triggerValidationAlert(getAuthError(lang, "PLAN_POLICY_VIOLATION") ?? t.studioLite.errorGeneric);
        return;
      }

      if (submitting.current) return;
      submitting.current = true;
      setIsProcessing(true);
      clearValidationAlert();

      let jobId = "";
      const videoTitle =
        trimmedPrompt.slice(0, 48) ||
        (t.wizardContract.defaultVideoTitle);
      const resolvedResolution: ResolutionOption =
        draftToRun.resolution &&
        planPolicy.allowedResolutions.includes(draftToRun.resolution)
          ? draftToRun.resolution
          : planPolicy.defaultResolution || "720p";

      const subtitlesEnabled = resolvedSubtitleStyle !== "none";

      const resolvedNarrationMode = draftToRun.narrationMode;
      const trimmedCustomHook =
        resolvedNarrationMode === "custom"
          ? String(draftToRun.customNarrationHook || "").trim()
          : "";
      const trimmedCustomOutroCta =
        resolvedNarrationMode === "custom"
          ? String(draftToRun.customOutroCta || "").trim()
          : "";
      const musicPayload = buildMusicPayloadFromKey(draftToRun.musicKey);

      try {
        const userRecord = user as {
          id?: string;
          _id?: string;
          email?: string;
        } | null;
        const userId = userRecord?.id || userRecord?._id || null;
        const email = userRecord?.email || null;

        const headers: Record<string, string> = {
          "Content-Type": "application/json",
        };

        const includeNativeAudio = false;

        const masterPayload = {
          jobId,
          userId,
          email,
          title: videoTitle,
          product: "studio_lite",
          language: contentLanguage,
          prompt: trimmedPrompt,
          mode: draftToRun.mode,
          category: draftToRun.categoryId,
          preset: draftToRun.presetId,
          presetVariant: null,
          visualStyle: draftToRun.visualFormatId,
          styleFormat: draftToRun.visualFormatId,
          narrationMode: resolvedNarrationMode,
          customNarrationHook: trimmedCustomHook,
          customOutroCta: trimmedCustomOutroCta,
          mediaMode: resolvedMediaMode,
          includeNativeAudio,
          aspectRatio: draftToRun.aspectRatio,
          resolution: resolvedResolution,
          durationSec: draftToRun.durationSec,
          voice: chosenVoice.id,
          musicKey: musicPayload.musicKey,
          music: musicPayload.music,
          musicConfig: musicPayload.musicConfig,
          settings: {
            subtitles: { enabled: subtitlesEnabled, styleKey: resolvedSubtitleStyle },
            music: musicPayload.settingsMusic,
          },
          subtitlesEnabled,
          subtitleStyle: resolvedSubtitleStyle,
          plan: normalizedPlan,
          useMockMotion: USE_MOCK_MOTION,
          acceptedTerms: true,
          acceptedAiDisclaimer: true,
          meta: {
            jobId,
            userId,
            email,
            userPlan: normalizedPlan,
            product: "studio_lite",
            category: draftToRun.categoryId,
            preset: draftToRun.presetId,
            presetVariant: null,
            narrationMode: resolvedNarrationMode,
            customNarrationHook: trimmedCustomHook,
            customOutroCta: trimmedCustomOutroCta,
            targetDurationSeconds: draftToRun.durationSec,
            language: contentLanguage,
            mediaMode: resolvedMediaMode,
            includeNativeAudio,
            resolution: resolvedResolution,
            subtitlesEnabled,
            subtitleStyle: resolvedSubtitleStyle,
            useMockMotion: USE_MOCK_MOTION,
          },
          userInputs: {
            rawContent: trimmedPrompt,
            prompt: trimmedPrompt,
            topic: videoTitle,
            script: draftToRun.mode === "custom_script" ? trimmedPrompt : "",
            inputMode: draftToRun.mode,
            mode: draftToRun.mode,
            category: draftToRun.categoryId,
            preset: draftToRun.presetId,
            presetVariant: null,
            visualStyle: draftToRun.visualFormatId,
            narrationMode: resolvedNarrationMode,
            customNarrationHook: trimmedCustomHook,
            customOutroCta: trimmedCustomOutroCta,
            language: contentLanguage,
          },
          videoConfig: {
            category: draftToRun.categoryId,
            preset: draftToRun.presetId,
            presetVariant: null,
            visualStyle: draftToRun.visualFormatId,
            styleFormat: draftToRun.visualFormatId,
            narrationMode: resolvedNarrationMode,
            customNarrationHook: trimmedCustomHook,
            customOutroCta: trimmedCustomOutroCta,
            mediaMode: resolvedMediaMode,
            includeNativeAudio,
            mediaGeneration: {
              mode: resolvedMediaMode,
              includeNativeAudio,
              useShortVideoClipsService: false,
            },
            aspectRatio: draftToRun.aspectRatio,
            resolution: resolvedResolution,
            durationSec: draftToRun.durationSec,
            durationSeconds: draftToRun.durationSec,
            subtitlesEnabled,
            subtitles: subtitlesEnabled,
            subtitleStyle: resolvedSubtitleStyle,
          },
          voiceConfig: {
            key: chosenVoice.id,
            voiceKey: chosenVoice.id,
            voiceId: chosenVoice.voiceId,
            voiceName: chosenVoice.voiceName,
            language: chosenVoice.language,
          },
        };

        const requestBytes = new TextEncoder().encode(JSON.stringify(masterPayload));
        const requestHash = await crypto.subtle.digest("SHA-256", requestBytes);
        const signature = Array.from(new Uint8Array(requestHash), (byte) =>
          byte.toString(16).padStart(2, "0")
        ).join("");
        const currentNarrationIssue = narrationSelectionIssue(draftToRun, currentPlanPolicy.current);
        if (currentNarrationIssue) {
          setIsProcessing(false);
          updateDraft(prev => ({ ...prev, currentStep: 2 }));
          triggerValidationAlert(t.uiText.narrationControls[currentNarrationIssue]);
          return;
        }
        const submissionMusicIssue = checkCurrentMusicSelection(draftToRun.musicKey);
        if (submissionMusicIssue) {
          setIsProcessing(false);
          updateDraft(prev => ({ ...prev, currentStep: 4 }));
          triggerValidationAlert(t.uiText.musicControls[submissionMusicIssue]);
          return;
        }
        const attemptKey = `cempa_generation_attempt:${userId || email}:${signature}`;
        jobId = localStorage.getItem(attemptKey) || `job_${crypto.randomUUID()}`;
        localStorage.setItem(attemptKey, jobId);
        masterPayload.jobId = jobId;
        masterPayload.meta.jobId = jobId;

        const response = await fetch(`${API_BASE_URL}${PIPELINE_ENDPOINT}`, {
          method: "POST",
          credentials: 'include',
          headers,
          body: JSON.stringify(masterPayload),
        });

        const data = await response.json().catch(() => ({}));

        if (!response.ok || data?.success === false) {
          setIsProcessing(false);
          if (response.status === 401) {
            const pending = { draft: draftToRun, pendingGenerateAfterAuth: true, updatedAt: Date.now() };
            saveWizardState(pending);
            setWizardState(pending);
            clearSession(true);
            onRequireAuth?.(draftToRun, true);
          }
          if (data?.code === "STUDIO_LITE_MUSIC_INVALID" || data?.code === "STUDIO_LITE_MUSIC_UNAVAILABLE") {
            if (data.code === "STUDIO_LITE_MUSIC_UNAVAILABLE") {
              setMusicRequest(previous => previous?.key === musicContextKey
                ? { key: musicContextKey, catalog: { status: "catalogStale" } } : previous);
            }
            updateDraft(prev => ({ ...prev, currentStep: 4 }));
            triggerValidationAlert(t.uiText.musicControls.chooseAvailable);
            return;
          }
          if (data?.code === "INSUFFICIENT_GENERATION_CREDITS" && typeof data.remainingCredits === "number") {
            onInsufficientCredits?.(data.remainingCredits);
          }
          triggerValidationAlert(
            t.studioLite.errorGeneric,
            { code: typeof data?.code === "string" ? data.code : undefined }
          );
          return;
        }

        const pipelineResult =
          data?.payload && typeof data.payload === "object"
            ? data.payload
            : data?.data && typeof data.data === "object"
            ? data.data
            : data;

        const resolvedJobId =
          pipelineResult?.jobId ||
          pipelineResult?.meta?.jobId ||
          data?.jobId ||
          jobId;

        const resolvedVideoUrl =
          pipelineResult?.videoUrl ||
          pipelineResult?.video?.videoUrl ||
          pipelineResult?.renderResult?.videoUrl ||
          data?.videoUrl ||
          (USE_MOCK_MOTION ? MOCK_MOTION_VIDEO_URL : undefined);

        const updatedCredits =
          typeof data?.creditsRemaining === "number"
            ? data.creditsRemaining
            : typeof pipelineResult?.creditsRemaining === "number"
            ? pipelineResult.creditsRemaining
            : typeof data?.credits === "number"
            ? data.credits
            : undefined;

        if (!resolvedVideoUrl || updatedCredits === undefined) {
          setIsProcessing(false);
          triggerValidationAlert(getAuthError(lang, "JOB_FINALIZATION_PENDING")!);
          return;
        }
        localStorage.removeItem(attemptKey);
        clearWizardStorage();
        const freshInitial = createInitialWizardState("");
        const resetState: PersistedWizardState = {
          ...freshInitial,
          draft: sanitizeDraftForPolicy(
            {
              ...freshInitial.draft,
              contentLanguage,
              currentStep: 1,
              prompt: "",
              presetVariant: null,
              subtitlesEnabled: true,
              subtitleStyle: "auto",
              musicKey: "auto_mix",
            } as DraftWithOptions,
            normalizedPlan,
            remoteCatalog
          ),
          pendingGenerateAfterAuth: false,
          updatedAt: Date.now(),
        };
        saveWizardState(resetState);
        setWizardState(resetState);
        setResetNonce((n) => n + 1);
        setAcceptedTerms(false);
        setShowTermsError(false);
        setAcceptedAiDisclaimer(false);
        setShowAiDisclaimerError(false);

        setIsProcessing(false);
        onGenerationCompleted?.({
          jobId: resolvedJobId,
          videoUrl: resolvedVideoUrl,
          title: pipelineResult?.title || data?.title || videoTitle,
          prompt: trimmedPrompt,
          presetId: draftToRun.presetId,
          styleFormatId: draftToRun.visualFormatId,
          aspectRatio: draftToRun.aspectRatio,
          resolution: resolvedResolution,
          durationSec: draftToRun.durationSec,
          voice: chosenVoice.id,
          subtitlesEnabled,
          subtitleStyle: resolvedSubtitleStyle,
          creditsRemaining: updatedCredits,
        });
      } catch (err) {
        console.error("Error connecting Wizard to pipeline backend:", err);
        setIsProcessing(false);
        triggerValidationAlert(
          t.wizardContract.pipelineConnectionError
        );
      } finally {
        submitting.current = false;
      }
    },
    [
      activeVoices,
      checkCurrentMusicSelection,
      musicCatalog,
      musicContextKey,
      contentLanguage,
      language,
      clearValidationAlert,
      lang,
      normalizedPlan,
      onGenerationCompleted,
      onInsufficientCredits,
      onRequireAuth,
      clearSession,
      t,
      planPolicy,
      remoteCatalog,
      triggerValidationAlert,
      getMediaModeError,
      updateDraft,
      user,
    ]
  );

  useEffect(() => {
    if (
      isAuthenticated &&
      wizardState.pendingGenerateAfterAuth &&
      remoteCatalog?.plan === normalizedPlan &&
      remoteCatalog.voiceLanguage === contentLanguage &&
      !isProcessing
    ) {
      const draftSnapshot = wizardState.draft as DraftWithOptions;
      const clearedPendingState: PersistedWizardState = {
        ...wizardState,
        pendingGenerateAfterAuth: false,
        updatedAt: Date.now(),
      };
      saveWizardState(clearedPendingState);
      setWizardState(clearedPendingState);
      void startGenerationFlow(draftSnapshot);
    }
  }, [contentLanguage, isAuthenticated, isProcessing, normalizedPlan, remoteCatalog,
    startGenerationFlow, wizardState]);

  const currentStep = wizardState.draft.currentStep;

  const handleStepSelect = (targetStep: WizardStepNumber) => {
    if (targetStep <= currentStep) {
      clearValidationAlert();
      updateDraft((prev) => ({ ...prev, currentStep: targetStep }));
    }
  };

  const handleBack = () => {
    clearValidationAlert();
    if (currentStep > 1) {
      const prevStep = (currentStep - 1) as WizardStepNumber;
      updateDraft((prev) => ({ ...prev, currentStep: prevStep }));
    } else {
      onBackToDashboard?.();
    }
  };

  const handleNextOrGenerate = () => {
    if (currentStep === 1 && !wizardState.draft.prompt.trim()) {
      triggerValidationAlert(
        t.wizardContract.contentRequiredToContinue,
        { step1Field: "prompt" }
      );
      return;
    }

    if (currentStep === 2 || currentStep === 5) {
      const narrationIssue = narrationSelectionIssue(wizardState.draft, planPolicy);
      if (narrationIssue) {
        if (currentStep !== 2) updateDraft(prev => ({ ...prev, currentStep: 2 }));
        triggerValidationAlert(t.uiText.narrationControls[narrationIssue]);
        return;
      }
    }

    if (currentStep === 4 || currentStep === 5) {
      const musicIssue = musicSelectionIssue(wizardState.draft.musicKey, musicCatalog);
      if (musicIssue) {
        if (currentStep !== 4) updateDraft(prev => ({ ...prev, currentStep: 4 }));
        triggerValidationAlert(t.uiText.musicControls[musicIssue]);
        return;
      }
    }

    if ((currentStep === 2 || currentStep === 5) &&
        !isPresetAvailable(wizardState.draft.presetId, normalizedPlan, remoteCatalog)) {
      if (currentStep !== 2) updateDraft((prev) => ({ ...prev, currentStep: 2 }));
      triggerValidationAlert(t.wizardContract.chooseAvailableNarrativePreset);
      return;
    }

    if (currentStep === 3 || currentStep === 5) {
      const formatError = getVisualFormatError(wizardState.draft, normalizedPlan, remoteCatalog);
      if (formatError) {
        if (currentStep !== 3) updateDraft((prev) => ({ ...prev, currentStep: 3 }));
        triggerValidationAlert(t.wizardContract[formatError]);
        return;
      }
    }

    if (currentStep === 3 || currentStep === 5) {
      const mediaModeError = getMediaModeError(wizardState.draft.mediaMode ?? "");
      if (mediaModeError) {
        if (currentStep !== 3) updateDraft((prev) => ({ ...prev, currentStep: 3 }));
        triggerValidationAlert(mediaModeError);
        return;
      }
    }

    if (currentStep === 4 || currentStep === 5) {
      const draft = wizardState.draft;
      const choice = draft.subtitlesEnabled === false ? "none" : draft.subtitleStyle ?? "auto";
      if (!isStudioLiteSubtitleAvailable(choice, normalizedPlan)) {
        if (currentStep !== 4) updateDraft(prev => ({ ...prev, currentStep: 4 }));
        triggerValidationAlert(t.uiText.wizardStep3.chooseSubtitleOption);
        return;
      }
    }

    if (currentStep === 4 || currentStep === 5) {
      if (!selectedVoice?.availableForPlan ||
          (selectedVoice.tier === "pro" && !planPolicy.allowProVoices)) {
        if (currentStep !== 4) updateDraft(prev => ({ ...prev, currentStep: 4 }));
        triggerValidationAlert(t.uiText.wizardStep4.chooseAvailableVoice);
        return;
      }
    }

    if ((currentStep === 1 || currentStep === 5) &&
        wizardState.draft.mode === "custom_script" && !planPolicy.allowCustomScript) {
      if (currentStep !== 1) updateDraft(prev => ({ ...prev, currentStep: 1 }));
      triggerValidationAlert(t.uiText.wizardStep4.customScriptPlanUnavailable);
      return;
    }

    if (currentStep < 5) {
      clearValidationAlert();
      const nextStep = (currentStep + 1) as WizardStepNumber;
      updateDraft((prev) => ({ ...prev, currentStep: nextStep }));
      return;
    }

    if (!wizardState.draft.prompt.trim()) {
      updateDraft((prev) => ({ ...prev, currentStep: 1 }));
      triggerValidationAlert(
        t.wizardContract.contentRequiredToGenerate,
        { step1Field: "prompt" }
      );
      return;
    }

    if (!acceptedTerms || !acceptedAiDisclaimer) {
      if (!acceptedTerms) {
        setShowTermsError(true);
      }
      if (!acceptedAiDisclaimer) {
        setShowAiDisclaimerError(true);
      }
      triggerValidationAlert(
        t.wizardContract.generationConsentRequired,
        { step5Field: !acceptedTerms ? "terms" : "aiDisclaimer" }
      );
      return;
    }

    if (!isAuthenticated) {
      const pendingState = { ...wizardState, pendingGenerateAfterAuth: true, updatedAt: Date.now() };
      saveWizardState(pendingState);
      setWizardState(pendingState);
      onRequireAuth?.(wizardState.draft);
      return;
    }

    void startGenerationFlow(wizardState.draft as DraftWithOptions);
  };

  const selectedCategory =
    activeCategories.find((item) => item.id === wizardState.draft.categoryId) ||
    activeCategories[0];

  const selectedVariant = activeVariants[0];

  const selectedPreset = activePresets.find((item) => item.id === wizardState.draft.presetId);

  const selectedFormat =
    activeFormats.find(
      (item) => item.id === wizardState.draft.visualFormatId
    );

  const savedPresetLabels = {
    en: getTranslations("en").wizardContract.savedNarrativePreset,
    es: getTranslations("es").wizardContract.savedNarrativePreset,
  };
  const activePresetLabels = wizardState.draft.presetId === "default"
    ? savedPresetLabels
    : selectedPreset?.label ?? PRESET_LOCALIZED_TEXT[wizardState.draft.presetId]?.label ?? savedPresetLabels;
  const activeFormatLabel = selectedFormat?.label[lang] || getStudioLiteVisualFormatText(
    lang, wizardState.draft.visualFormatId, wizardState.draft.visualFormatId
  ).label;

  const draftWithOpts = wizardState.draft as DraftWithOptions;
  const subtitlesEnabled =
    typeof draftWithOpts.subtitlesEnabled === "boolean"
      ? draftWithOpts.subtitlesEnabled
      : true;
  const subtitleStyle = draftWithOpts.subtitleStyle ?? "auto";
  const selectedMusicKey = normalizeWizardMusicKey(draftWithOpts.musicKey);

  return (
    <div className={styles.wizardShell}>
      <WizardContainer
        presentation={wizardPresentation}
        currentStep={currentStep}
        planLabel={planPolicy.label[lang]}
        isProcessing={isProcessing}
        validationMessage={getAuthError(lang, validationCode) ?? validationError}
        validationAlertKey={validationAlertKey}
        onDismissValidation={clearValidationAlert}
        onSelectStep={handleStepSelect}
        onBack={handleBack}
        onNextOrGenerate={handleNextOrGenerate}
      >
        {isProcessing ? (
          <WizardProcessingStep
            draft={wizardState.draft}
            visualFormatLabel={activeFormatLabel}
            voiceLabel={selectedVoice?.voiceName || wizardState.draft.voice}
            onCancel={() => setIsProcessing(false)}
          />
        ) : (
          <>
            {(currentStep === 1 || currentStep === 3) && (
              <WizardStep1
                section={currentStep === 1 ? "story" : "aspectRatio"}
                policyOverride={planPolicy}
                key={`step1-${resetNonce}`}
                mode={wizardState.draft.mode}
                prompt={wizardState.draft.prompt}
                durationSec={wizardState.draft.durationSec}
                aspectRatio={wizardState.draft.aspectRatio}
                planTier={normalizedPlan}
                errorField={step1ErrorField}
                errorNonce={fieldErrorNonce}
                onModeChange={(mode) =>
                  updateDraft((prev) => ({ ...prev, mode }))
                }
                onPromptChange={(prompt) =>
                  updateDraft((prev) => ({ ...prev, prompt }))
                }
                onDurationChange={(durationSec) =>
                  updateDraft((prev) => ({ ...prev, durationSec }))
                }
                onAspectRatioChange={(aspectRatio) =>
                  updateDraft((prev) => ({ ...prev, aspectRatio }))
                }
                onLockedScriptMode={() =>
                  triggerValidationAlert(
                    t.wizardContract.customScriptRequiresPlan
                  )
                }
              />
            )}

            {(currentStep === 2 || currentStep === 3) && (
              <WizardStep2
                section={currentStep === 2 ? "preset" : "format"}
                presets={activePresets}
                presetId={wizardState.draft.presetId}
                presetLabel={activePresetLabels[lang]}
                selectedFormatId={wizardState.draft.visualFormatId}
                needsFormatConfirmation={wizardState.draft.visualFormatId === "3d_render" &&
                  !wizardState.draft.visualFormatConfirmed}
                planTier={normalizedPlan}
                formats={activeFormats}
                onSelectPreset={handlePresetSelect}
                onSelectFormat={(visualFormatId) =>
                  updateDraft((prev) => ({ ...prev, visualFormatId, visualFormatConfirmed: true }))
                }
              />
            )}

            {(currentStep === 2 || currentStep === 4) && (
              <WizardStep4
                section={currentStep === 2 ? "narration" : "audio"}
                voice={selectedVoice?.id ?? wizardState.draft.voice}
                productionLanguage={contentLanguage}
                isCustomScript={wizardState.draft.mode === "custom_script"}
                onProductionLanguageChange={(contentLanguage) =>
                  updateDraft(prev => ({ ...prev, contentLanguage }))
                }
                narrationMode={wizardState.draft.narrationMode}
                scriptText={wizardState.draft.prompt}
                narrationIssue={narrationSelectionIssue(wizardState.draft, planPolicy)}
                customNarrationHook={wizardState.draft.customNarrationHook}
                customOutroCta={wizardState.draft.customOutroCta}
                presetLabels={activePresetLabels}
                selectedMusicKey={selectedMusicKey}
                musicCatalog={musicCatalog}
                planTier={normalizedPlan}
                voices={activeVoices}
                onVoiceChange={(voice) =>
                  updateDraft((prev) => ({ ...prev, voice }))
                }
                onNarrationModeChange={(narrationMode) =>
                  updateDraft((prev) => ({ ...prev, narrationMode }))
                }
                onCustomNarrationHookChange={(customNarrationHook) =>
                  updateDraft((prev) => ({ ...prev, customNarrationHook }))
                }
                onCustomOutroCtaChange={(customOutroCta) =>
                  updateDraft((prev) => ({ ...prev, customOutroCta }))
                }
                onMusicChange={(musicKey) => {
                  if (!checkCurrentMusicSelection(musicKey)) {
                    updateDraft((prev) => ({ ...prev, musicKey }));
                  }
                }}
              />
            )}

            {(currentStep === 3 || currentStep === 4) && (
              <WizardStep3
                section={currentStep === 3 ? "media" : "subtitles"}
                planTier={normalizedPlan}
                presetId={wizardState.draft.presetId}
                presetLabel={activePresetLabels[lang]}
                visualFormatLabel={activeFormatLabel}
                mediaMode={wizardState.draft.mediaMode}
                mediaModeOptions={MEDIA_MODE_OPTIONS.map(option => ({
                  ...option,
                  ...(remoteCatalog?.plan === normalizedPlan ? remoteCatalog.mediaModes?.[option.id] : {})
                }))}
                subtitlesEnabled={subtitlesEnabled}
                subtitleStyle={subtitleStyle}
                onMediaModeChange={(mediaMode) =>
                  updateDraft((prev) => ({ ...prev, mediaMode }))
                }
                onSubtitleStyleChange={(styleId) =>
                  updateDraft(prev => ({
                    ...prev,
                    subtitlesEnabled: styleId !== "none",
                    subtitleStyle: styleId,
                  }))
                }
              />
            )}

            {currentStep === 5 && (
              <WizardStep5
                draft={wizardState.draft}
                selectedMusicKey={selectedMusicKey}
                musicLabel={musicCatalog.status === "confirmed"
                  ? musicCatalog.tracks.find(({ id }) => id === selectedMusicKey)?.label : undefined}
                voiceLabel={selectedVoice?.voiceName}
                resolution={draftWithOpts.resolution || planPolicy.defaultResolution}
                categoryLabel={selectedCategory?.label[lang] || ""}
                variantLabel={selectedVariant?.label[lang] || ""}
                presetLabel={activePresetLabels[lang]}
                visualFormatLabel={activeFormatLabel}
                subtitlesEnabled={subtitlesEnabled}
                subtitleStyle={subtitleStyle}
                planTier={normalizedPlan}
                isAuthenticated={isAuthenticated}
                acceptedTerms={acceptedTerms}
                acceptedAiDisclaimer={acceptedAiDisclaimer}
                showTermsError={showTermsError}
                showAiDisclaimerError={showAiDisclaimerError}
                errorField={step5ErrorField}
                errorNonce={fieldErrorNonce}
                onAcceptedTermsChange={(checked) => {
                  setAcceptedTerms(checked);
                  if (checked) {
                    setShowTermsError(false);
                    if (step5ErrorField === "terms") {
                      setStep5ErrorField(
                        !acceptedAiDisclaimer ? "aiDisclaimer" : null
                      );
                    }
                    if (acceptedAiDisclaimer) {
                      clearValidationAlert();
                    }
                  }
                }}
                onAcceptedAiDisclaimerChange={(checked) => {
                  setAcceptedAiDisclaimer(checked);
                  if (checked) {
                    setShowAiDisclaimerError(false);
                    if (step5ErrorField === "aiDisclaimer") {
                      setStep5ErrorField(!acceptedTerms ? "terms" : null);
                    }
                    if (acceptedTerms) {
                      clearValidationAlert();
                    }
                  }
                }}
                onOpenLegalDoc={(docType) => {
                  setTermsModalType(docType);
                  setIsTermsModalOpen(true);
                }}
                onJumpToStep={(step) => {
                  clearValidationAlert();
                  updateDraft((prev) => ({ ...prev, currentStep: step }));
                }}
              />
            )}
          </>
        )}
      </WizardContainer>

      <TermsModal
        isOpen={isTermsModalOpen}
        type={termsModalType}
        onClose={() => setIsTermsModalOpen(false)}
        onAccept={() => {
          setAcceptedTerms(true);
          setShowTermsError(false);
          if (step5ErrorField === "terms") {
            setStep5ErrorField(!acceptedAiDisclaimer ? "aiDisclaimer" : null);
          }
          if (acceptedAiDisclaimer) {
            clearValidationAlert();
          }
        }}
      />
    </div>
  );
}

export { StudioLiteWorkspaceWizard };
export default StudioLiteWorkspaceWizard;
