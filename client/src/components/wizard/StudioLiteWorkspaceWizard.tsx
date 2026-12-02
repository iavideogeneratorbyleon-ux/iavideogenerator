//StudioLiteWorkspaceWizard
import { useCallback, useEffect, useMemo, useState } from "react";
import { useAuth } from "../../context/AuthContext";
import { useTranslation } from "../../hooks/useTranslations";
import { TermsModal, type LegalDocType } from "../terms-modal/TermsModal";
import WizardContainer, { type WizardStepNumber } from "./WizardContainer";
import WizardProcessingStep from "./WizardProcessingStep";
import WizardStep1 from "./WizardStep1";
import WizardStep2 from "./WizardStep2";
import WizardStep3 from "./WizardStep3";
import WizardStep4 from "./WizardStep4";
import WizardStep5 from "./WizardStep5";
import {
  PRESET_CATEGORY_ITEMS,
  PRESET_VARIANT_ITEMS,
  getPlanWizardPolicy,
  normalizePlanTier,
  type AllowedDurationSec,
  type PlanTier,
  type PresetCategoryDefinition,
  type PresetVariantDefinition,
  type ResolutionOption,
  type WizardInputMode,
  type WizardMediaMode,
  type WizardNarrationMode,
} from "./wizardPlanConfig";
import {
  clearWizardStorage,
  createInitialWizardState,
  loadWizardState,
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
  onRequireAuth?: (draft: StudioLiteDraft) => void;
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
  language: "es" | "en";
  profile: string;
  tier: "free" | "pro";
  label: { en: string; es: string };
  trending?: boolean;
  isNew?: boolean;
  availableForPlan?: boolean;
}

export interface SubtitleStyleOptionItem {
  id: string;
  fontFamily: string;
  label: { en: string; es: string };
  description: { en: string; es: string };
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
    label: { en: "Default", es: "Default" },
    description: {
      en: "Balanced, clear, and engaging pacing with natural framing.",
      es: "Ritmo equilibrado, claro y atractivo con encuadre natural.",
    },
  },
  cinematic: {
    label: { en: "Cinematic", es: "Cinematográficos" },
    description: {
      en: "Dramatic, evocative storytelling with cinema lighting and depth.",
      es: "Narrativa dramática y evocadora con iluminación y profundidad de cine.",
    },
  },
  educational: {
    label: {
      en: "Educational & Explanatory",
      es: "Educativos y explicativos",
    },
    description: {
      en: "Clear, structured explanations designed for easy learning.",
      es: "Explicaciones claras y estructuradas diseñadas para aprender fácil.",
    },
  },
  storytelling: {
    label: { en: "Storytelling & Narrative", es: "Storytelling y narrativos" },
    description: {
      en: "Narrative arc with setup, rising tension, and memorable resolution.",
      es: "Arco narrativo con inicio, desarrollo y desenlace memorable.",
    },
  },
  animated_entertainment: {
    label: {
      en: "Animation & Entertainment",
      es: "Animación y entretenimiento",
    },
    description: {
      en: "Expressive, lively, character-driven visual storytelling.",
      es: "Narrativa visual expresiva, dinámica y centrada en personajes.",
    },
  },
  viral_social: {
    label: {
      en: "Social & Viral",
      es: "Redes sociales y contenido viral",
    },
    description: {
      en: "Punchy, fast-paced hooks built for short-form retention.",
      es: "Ganchos directos y ritmo ágil pensados para retención viral.",
    },
  },
  motivational: {
    label: {
      en: "Motivational & Inspirational",
      es: "Motivacionales e inspiracionales",
    },
    description: {
      en: "Uplifting, emotional momentum with aspirational imagery.",
      es: "Impulso emocional e inspirador con narrativa de superación.",
    },
  },
  tech_futuristic: {
    label: {
      en: "Technology & Futuristic",
      es: "Tecnológicos y futuristas",
    },
    description: {
      en: "Sharp, forward-looking visuals for AI, science, and innovation.",
      es: "Visuales modernos y futuristas para IA, ciencia e innovación.",
    },
  },
  travel_nature: {
    label: {
      en: "Travel, Nature & Experiences",
      es: "Viajes, naturaleza y experiencias",
    },
    description: {
      en: "Immersive landscapes, journeys, and observational documentary pacing.",
      es: "Paisajes inmersivos, viajes y ritmo documental observacional.",
    },
  },
  corporate_pro: {
    label: {
      en: "Corporate & Professional",
      es: "Corporativos y profesionales",
    },
    description: {
      en: "Formal, structured, credible presentation for brands and teams.",
      es: "Presentación formal, estructurada y profesional para marcas y equipos.",
    },
  },
  horror_mystery: {
    label: { en: "Horror & Mystery", es: "Terror y misterio" },
    description: {
      en: "Eerie, suspenseful pacing with moody shadows and tension.",
      es: "Ritmo inquietante y de suspenso con atmósfera oscura y tensión.",
    },
  },
  humor_comedy: {
    label: { en: "Humor & Comedy", es: "Humor y comedia" },
    description: {
      en: "Lighthearted, witty, playful delivery with snappy timing.",
      es: "Entrega ingeniosa, ligera y divertida con ritmo ágil.",
    },
  },
  biographies: {
    label: {
      en: "Biographies & Personal History",
      es: "Biografías e historia personal",
    },
    description: {
      en: "Reflective, chronological life stories and defining turning points.",
      es: "Historias de vida cronológicas y momentos clave con tono humano.",
    },
  },
  finance_business: {
    label: { en: "Finance & Business", es: "Finanzas y negocios" },
    description: {
      en: "Pragmatic, analytical breakdowns of markets, money, and strategy.",
      es: "Análisis claros y prácticos sobre mercados, dinero y estrategia.",
    },
  },
  reviews_comparisons: {
    label: { en: "Reviews & Comparisons", es: "Reviews y comparativas" },
    description: {
      en: "Candid, structured verdicts and side-by-side product comparisons.",
      es: "Veredictos honestos y comparativas estructuradas lado a lado.",
    },
  },
  minimalist: {
    label: { en: "Minimalist", es: "Minimalista" },
    description: {
      en: "Calm, concise, intentional pacing with clean visual space.",
      es: "Ritmo sereno, conciso e intencional con composición limpia.",
    },
  },
};

export const SUBTITLE_STYLE_OPTIONS: SubtitleStyleOptionItem[] = [
  {
    id: "auto",
    fontFamily: "Preset Default",
    label: { en: "Match Preset Style", es: "Según Preset (Automático)" },
    description: {
      en: "Uses the subtitle typography and styling mapped to the selected preset.",
      es: "Usa la tipografía y estilo de subtítulos asignados al preset elegido.",
    },
  },
  {
    id: "standard_enhanced",
    fontFamily: "Inter",
    label: { en: "Standard Enhanced (Inter)", es: "Estándar Mejorado (Inter)" },
    description: {
      en: "Clean high-contrast subtitles with balanced line spacing.",
      es: "Subtítulos limpios de alto contraste con espaciado equilibrado.",
    },
  },
  {
    id: "educational_clarity",
    fontFamily: "Plus Jakarta Sans",
    label: {
      en: "Educational Clarity (Plus Jakarta Sans)",
      es: "Claridad Educativa (Plus Jakarta Sans)",
    },
    description: {
      en: "Crisp, legible captions suited for tutorials and explainers.",
      es: "Subtítulos nítidos y legibles ideales para tutoriales y explicaciones.",
    },
  },
  {
    id: "minimalist_editorial",
    fontFamily: "Inter",
    label: { en: "Minimalist Editorial (Inter)", es: "Editorial Minimalista (Inter)" },
    description: {
      en: "Subtle, refined editorial captions with wider line spacing.",
      es: "Subtítulos sobrios y editoriales con mayor interlineado.",
    },
  },
  {
    id: "documentary_clean",
    fontFamily: "Source Sans 3",
    label: {
      en: "Documentary Clean (Source Sans 3)",
      es: "Documental Limpio (Source Sans 3)",
    },
    description: {
      en: "Neutral, journalistic captions for non-fiction storytelling.",
      es: "Subtítulos neutros y claros para narrativa documental.",
    },
  },
  {
    id: "cinematic_film",
    fontFamily: "Cormorant Garamond",
    label: {
      en: "Cinematic Film (Cormorant Garamond)",
      es: "Cine Cinematográfico (Cormorant Garamond)",
    },
    description: {
      en: "Warm theatrical serif captions with subtle dark outline.",
      es: "Subtítulos con serifa cinematográfica y contorno suave.",
    },
  },
  {
    id: "netflix_series",
    fontFamily: "Bebas Neue",
    label: {
      en: "Series Docuseries (Bebas Neue)",
      es: "Docuserie (Bebas Neue)",
    },
    description: {
      en: "Condensed uppercase display captions inspired by streaming series.",
      es: "Subtítulos condensados en mayúsculas estilo docuserie.",
    },
  },
  {
    id: "luxury_champagne",
    fontFamily: "Playfair Display",
    label: {
      en: "Luxury Champagne (Playfair Display)",
      es: "Lujo Champagne (Playfair Display)",
    },
    description: {
      en: "Champagne-toned editorial serif captions for premium brands.",
      es: "Subtítulos con serifa en tono champagne para marcas premium.",
    },
  },
  {
    id: "tech_cyan_sharp",
    fontFamily: "Space Grotesk",
    label: {
      en: "Tech Cyan Sharp (Space Grotesk)",
      es: "Tech Cian Nítido (Space Grotesk)",
    },
    description: {
      en: "Modern geometric captions with cyan tint for tech topics.",
      es: "Subtítulos geométricos modernos con tono cian para tecnología.",
    },
  },
  {
    id: "viral_punch",
    fontFamily: "Montserrat",
    label: { en: "Viral Punch (Montserrat)", es: "Impacto Viral (Montserrat)" },
    description: {
      en: "Bold, high-impact captions built for short-form retention.",
      es: "Subtítulos llamativos pensados para retención en formato corto.",
    },
  },
  {
    id: "mr_beast_bold",
    fontFamily: "Anton",
    label: {
      en: "Bold Yellow Display (Anton)",
      es: "Impacto Amarillo (Anton)",
    },
    description: {
      en: "Heavy condensed yellow display captions with strong outline.",
      es: "Subtítulos condensados en amarillo intenso con contorno marcado.",
    },
  },
  {
    id: "mystery_cinema",
    fontFamily: "Cinzel",
    label: {
      en: "Mystery Cinema (Cinzel)",
      es: "Misterio Cinematográfico (Cinzel)",
    },
    description: {
      en: "Atmospheric serif captions for suspense and mystery narratives.",
      es: "Subtítulos atmosféricos para historias de suspenso y misterio.",
    },
  },
];

type DraftWithOptions = StudioLiteDraft & {
  subtitlesEnabled?: boolean;
  subtitleStyle?: string;
  mediaMode?: WizardMediaMode;
  resolution?: ResolutionOption;
};

interface RemoteCatalogState {
  categories?: CatalogCategoryDef[];
  variants?: CatalogVariantDef[];
  formats?: VisualFormatItem[];
  voices?: VoiceOptionItem[];
  presets?: PresetOptionItem[];
  defaults?: {
    preset?: string;
    presetVariant?: string;
    visualStyle?: string;
    mediaMode?: string;
    aspectRatio?: WizardAspectRatio;
    resolution?: ResolutionOption;
    durationSeconds?: number;
    allowedDurationsSec?: AllowedDurationSec[];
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

function isVariantEnabledForCatalog(
  variant: CatalogVariantDef,
  policyVariants: unknown,
  hasRemoteVariants: boolean
): boolean {
  if (typeof variant.availableForPlan === "boolean") {
    return variant.availableForPlan;
  }
  if (hasRemoteVariants) {
    return !variant.isPaidOnly;
  }
  return isPolicyListAllowed(policyVariants, variant.id);
}

function isFormatEnabledForCatalog(
  fmt: VisualFormatItem,
  policyFormats: unknown,
  hasRemoteFormats: boolean
): boolean {
  if (typeof fmt.availableForPlan === "boolean") {
    return fmt.availableForPlan;
  }
  if (hasRemoteFormats) {
    return !fmt.isPaidOnly;
  }
  return isPolicyListAllowed(policyFormats, fmt.id);
}

function sanitizeDraftForPolicy(
  draft: DraftWithOptions,
  planTier: PlanTier,
  lang: "es" | "en",
  catalogOverride?: RemoteCatalogState | null
): DraftWithOptions {
  const policy = getPlanWizardPolicy(planTier);
  const hasRemoteCategories = Boolean(catalogOverride?.categories?.length);
  const hasRemoteVariants = Boolean(catalogOverride?.variants?.length);
  const hasRemoteFormats = Boolean(catalogOverride?.formats?.length);

  const categoryList: CatalogCategoryDef[] = hasRemoteCategories
    ? dedupeById(catalogOverride!.categories!)
    : PRESET_CATEGORY_ITEMS;
  const variantList: CatalogVariantDef[] = hasRemoteVariants
    ? dedupeById(catalogOverride!.variants!)
    : PRESET_VARIANT_ITEMS;
  const formatList: VisualFormatItem[] = hasRemoteFormats
    ? dedupeById(catalogOverride!.formats!)
    : [];
  const voiceList: VoiceOptionItem[] = catalogOverride?.voices?.length
    ? dedupeById(catalogOverride.voices)
    : [];
  const presetList: PresetOptionItem[] = catalogOverride?.presets?.length
    ? dedupeById(catalogOverride.presets)
    : [];

  const requestedScriptMode =
    draft.mode === "custom_script" || (draft.mode as string) === "script";
  const nextMode: WizardInputMode =
    requestedScriptMode && policy.allowCustomScript ? "custom_script" : "idea";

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

  const matchedVariant = variantList.find((v) => v.id === draft.presetVariant);
  const variantEnabled = matchedVariant
    ? isVariantEnabledForCatalog(
        matchedVariant,
        policy.variants,
        hasRemoteVariants
      )
    : false;

  const validVariantForCategory =
    variantEnabled && matchedVariant!.categoryId === nextCategoryId
      ? matchedVariant!
      : variantList.find(
          (v) =>
            v.id === activeCategoryDef?.defaultVariantId &&
            isVariantEnabledForCatalog(v, policy.variants, hasRemoteVariants)
        ) ||
        variantList.find(
          (v) =>
            v.categoryId === nextCategoryId &&
            isVariantEnabledForCatalog(v, policy.variants, hasRemoteVariants)
        ) ||
        variantList.find((v) => v.categoryId === nextCategoryId) ||
        variantList[0];

  const rawPresetCandidate =
    draft.presetId ||
    validVariantForCategory?.basePreset ||
    activeCategoryDef?.basePreset ||
    catalogOverride?.defaults?.preset ||
    "default";
  const matchedPreset = presetList.find((p) => p.id === rawPresetCandidate);
  const presetEnabled = matchedPreset
    ? typeof matchedPreset.availableForPlan === "boolean"
      ? matchedPreset.availableForPlan
      : !matchedPreset.isPaidOnly ||
        isPolicyListAllowed(policy.presets, rawPresetCandidate)
    : isPolicyListAllowed(policy.presets, rawPresetCandidate);
  const nextPresetId = presetEnabled
    ? rawPresetCandidate
    : catalogOverride?.defaults?.preset || policy.defaultPresetId;

  const mappedStyle = draft.visualFormatId;
  const matchedFormat = formatList.find((f) => f.id === mappedStyle);
  const formatEnabled = matchedFormat
    ? isFormatEnabledForCatalog(
        matchedFormat,
        policy.styleFormats,
        hasRemoteFormats
      )
    : false;
  const defaultStyleCandidate =
    catalogOverride?.defaults?.visualStyle &&
    formatList.some((f) => f.id === catalogOverride.defaults?.visualStyle)
      ? catalogOverride.defaults.visualStyle
      : policy.defaultStyleFormatId;
  const nextVisualFormatId = formatEnabled
    ? mappedStyle
    : defaultStyleCandidate;

  const nextNarrationMode: WizardNarrationMode =
    draft.narrationMode &&
    policy.allowedNarrationModes.includes(draft.narrationMode)
      ? draft.narrationMode
      : policy.defaultNarrationMode;

  const maxHookLen = policy.allowCustomNarrationHooks
    ? policy.maxCustomHookLength
    : 0;
  const nextCustomNarrationHook =
    nextNarrationMode === "custom" && maxHookLen > 0
      ? String(draft.customNarrationHook || "").slice(0, maxHookLen)
      : "";
  const nextCustomOutroCta =
    nextNarrationMode === "custom" && maxHookLen > 0
      ? String(draft.customOutroCta || "").slice(0, maxHookLen)
      : "";

  const nextAspectRatio: WizardAspectRatio =
    policy.allowedAspectRatios.includes(draft.aspectRatio)
      ? draft.aspectRatio
      : catalogOverride?.defaults?.aspectRatio ||
        (policy.defaultAspectRatio as WizardAspectRatio);

  const nextDurationSec: AllowedDurationSec =
    policy.allowedDurationsSec.includes(draft.durationSec as AllowedDurationSec)
      ? (draft.durationSec as AllowedDurationSec)
      : policy.defaultDurationSec;

  const nextResolution: ResolutionOption =
    draft.resolution && policy.allowedResolutions.includes(draft.resolution)
      ? draft.resolution
      : catalogOverride?.defaults?.resolution || policy.defaultResolution;

  const matchedVoice = voiceList.find((v) => v.id === draft.voice);
  const allowProVoices = policy.allowProVoices;
  const fallbackVoiceId = lang === "es" ? "es_voice_1" : "en_voice_1";
  const voiceAllowed = matchedVoice
    ? typeof matchedVoice.availableForPlan === "boolean"
      ? matchedVoice.availableForPlan
      : matchedVoice.tier === "free" || allowProVoices
    : false;
  const nextVoice = voiceAllowed ? matchedVoice!.id : fallbackVoiceId;

  const subtitlesEnabled =
    typeof draft.subtitlesEnabled === "boolean"
      ? draft.subtitlesEnabled
      : policy.allowSubtitles;

  const validSubtitleStyleIds = new Set(
    SUBTITLE_STYLE_OPTIONS.map((s) => s.id)
  );
  const subtitleStyle =
    policy.subtitleMode === "preset_styled" &&
    draft.subtitleStyle &&
    validSubtitleStyleIds.has(draft.subtitleStyle)
      ? draft.subtitleStyle
      : "auto";

  const mediaMode: WizardMediaMode =
    draft.mediaMode === "motion" ||
    draft.mediaMode === "image_motion" ||
    draft.mediaMode === "stock" ||
    (draft.mediaMode as string) === "short_video_clips"
      ? draft.mediaMode
      : "motion";

  return {
    ...draft,
    mode: nextMode,
    categoryId: nextCategoryId,
    presetVariant: validVariantForCategory?.id ?? draft.presetVariant,
    presetId: nextPresetId,
    visualFormatId: nextVisualFormatId,
    narrationMode: nextNarrationMode,
    customNarrationHook: nextCustomNarrationHook,
    customOutroCta: nextCustomOutroCta,
    aspectRatio: nextAspectRatio,
    durationSec: nextDurationSec,
    resolution: nextResolution,
    voice: nextVoice,
    subtitlesEnabled,
    subtitleStyle,
    mediaMode,
  };
}

function StudioLiteWorkspaceWizard({
  initialPrompt = "",
  onRequireAuth,
  onGenerationCompleted,
  onBackToDashboard,
}: StudioLiteWorkspaceWizardProps) {
  const { language } = useTranslation();
  const { isAuthenticated, planTier, user } = useAuth();
  const lang: "es" | "en" = language === "es" ? "es" : "en";
  const normalizedPlan = normalizePlanTier(planTier);
  const planPolicy = useMemo(
    () => getPlanWizardPolicy(normalizedPlan),
    [normalizedPlan]
  );

  const [remoteCatalog, setRemoteCatalog] = useState<RemoteCatalogState | null>(
    null
  );

  const activeCategories: CatalogCategoryDef[] =
    remoteCatalog?.categories?.length
      ? dedupeById(remoteCatalog.categories)
      : PRESET_CATEGORY_ITEMS;

  const activeVariants: CatalogVariantDef[] = remoteCatalog?.variants?.length
    ? dedupeById(remoteCatalog.variants)
    : PRESET_VARIANT_ITEMS;

  const activeFormats: VisualFormatItem[] = remoteCatalog?.formats?.length
    ? dedupeById(remoteCatalog.formats)
    : [];

  const activeVoices: VoiceOptionItem[] = remoteCatalog?.voices?.length
    ? dedupeById(remoteCatalog.voices)
    : [];

  const activePresets: PresetOptionItem[] = remoteCatalog?.presets?.length
    ? dedupeById(remoteCatalog.presets)
    : [];

  const [wizardState, setWizardState] = useState<PersistedWizardState>(() => {
    const loaded = loadWizardState(initialPrompt);
    return {
      ...loaded,
      draft: sanitizeDraftForPolicy(
        loaded.draft as DraftWithOptions,
        normalizePlanTier(planTier),
        lang
      ),
      updatedAt: Date.now(),
    };
  });

  const [validationError, setValidationError] = useState<string>("");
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

  useEffect(() => {
    let cancelled = false;

    async function loadBackendCatalog() {
      try {
        const params = new URLSearchParams({
          plan: normalizedPlan,
          language: lang,
        });
        const res = await fetch(
          `${API_BASE_URL}/api/studio-lite/catalog?${params.toString()}`
        );
        if (!res.ok) return;
        const data = await res.json();
        if (!data?.success || !data?.catalog || cancelled) return;

        const catData = data.catalog;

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
                  const autoDesc =
                    subPresetsList.length > 0
                      ? `${c.description || ""} (${subPresetsList.join(", ")})`.trim()
                      : c.description || "";
                  return {
                    id: c.key,
                    basePreset:
                      c.basePreset || fallbackCat?.basePreset || "default",
                    defaultVariantId:
                      c.defaultVariant || fallbackCat?.defaultVariantId || "",
                    badge: fallbackCat?.badge || {
                      en: c.trending ? "Trending" : c.isNew ? "New" : "Catalog",
                      es: c.trending
                        ? "Tendencia"
                        : c.isNew
                        ? "Nuevo"
                        : "Catálogo",
                    },
                    label: {
                      en: c.label || fallbackCat?.label.en || c.key,
                      es: c.label || fallbackCat?.label.es || c.key,
                    },
                    description: {
                      en: autoDesc || fallbackCat?.description.en || "",
                      es: autoDesc || fallbackCat?.description.es || "",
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

        const mappedVariants: CatalogVariantDef[] | undefined =
          Array.isArray(catData.presetVariants)
            ? dedupeById(
                catData.presetVariants.map((v: any) => {
                  const fallbackVar = PRESET_VARIANT_ITEMS.find(
                    (item) => item.id === v.key
                  );
                  const motionDesc = v.motion
                    ? `${lang === "es" ? "Movimiento" : "Motion"}: ${v.motion}`
                    : "";
                  return {
                    id: v.key,
                    categoryId: v.category || fallbackVar?.categoryId || "",
                    basePreset:
                      v.basePreset || fallbackVar?.basePreset || "default",
                    suggestedVisualStyle:
                      v.visualStyle ||
                      fallbackVar?.suggestedVisualStyle ||
                      "minimalist_flat",
                    badge: fallbackVar?.badge || {
                      en: v.trending ? "Trending" : v.isNew ? "New" : "Variant",
                      es: v.trending
                        ? "Tendencia"
                        : v.isNew
                        ? "Nuevo"
                        : "Variante",
                    },
                    label: {
                      en: v.label || fallbackVar?.label.en || v.key,
                      es: v.label || fallbackVar?.label.es || v.key,
                    },
                    description: {
                      en: motionDesc || fallbackVar?.description.en || "",
                      es: motionDesc || fallbackVar?.description.es || "",
                    },
                    isPaidOnly:
                      typeof v.isPaidOnly === "boolean"
                        ? v.isPaidOnly
                        : v.availableForPlan === false,
                    trending: Boolean(v.trending),
                    isNew: Boolean(v.isNew),
                    availableForPlan:
                      typeof v.availableForPlan === "boolean"
                        ? v.availableForPlan
                        : v.enabled !== false,
                    motion: v.motion || "",
                  };
                })
              )
            : undefined;

        const mappedFormats: VisualFormatItem[] | undefined = Array.isArray(
          catData.visualFormats?.visualStyles
        )
          ? dedupeById(
              catData.visualFormats.visualStyles.map((s: any) => ({
                id: s.key,
                badge: {
                  en: s.trending ? "Trending" : s.isNew ? "New" : "Style",
                  es: s.trending ? "Tendencia" : s.isNew ? "Nuevo" : "Estilo",
                },
                label: {
                  en: s.label || s.key,
                  es: s.label || s.key,
                },
                description: {
                  en: "",
                  es: "",
                },
                isPaidOnly:
                  typeof s.availableForPlan === "boolean"
                    ? !s.availableForPlan
                    : undefined,
                trending: Boolean(s.trending),
                isNew: Boolean(s.isNew),
                availableForPlan:
                  typeof s.availableForPlan === "boolean"
                    ? s.availableForPlan
                    : true,
              }))
            )
          : undefined;

        const mappedVoices: VoiceOptionItem[] | undefined = Array.isArray(
          catData.voices
        )
          ? dedupeById(
              catData.voices.map((vc: any) => ({
                id: vc.key || vc.id,
                voiceId: vc.id || "",
                voiceName: vc.voiceName || vc.name || vc.key,
                language: (vc.language === "es" ? "es" : "en") as "es" | "en",
                profile: vc.profile || "flexible_dynamic",
                tier: (vc.tier === "pro" ? "pro" : "free") as "free" | "pro",
                label: {
                  en: `${vc.voiceName} · ${vc.key}`,
                  es: `${vc.voiceName} · ${vc.key}`,
                },
                trending: Boolean(vc.trending),
                isNew: Boolean(vc.isNew),
                availableForPlan:
                  typeof vc.availableForPlan === "boolean"
                    ? vc.availableForPlan
                    : true,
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
                  const fallbackToneDesc = pr.scriptDirective?.tone
                    ? `${pr.scriptDirective.tone}${
                        pr.scriptDirective.pacing
                          ? ` (${pr.scriptDirective.pacing})`
                          : ""
                      }`
                    : "";
                  const resolvedEnLabel =
                    localized?.label.en ||
                    (catData.language === "en" && pr.label
                      ? pr.label
                      : pr.key);
                  const resolvedEsLabel =
                    localized?.label.es || pr.label || pr.key;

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
                      en: localized?.description.en || fallbackToneDesc,
                      es: localized?.description.es || fallbackToneDesc,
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

        setRemoteCatalog({
          categories: mappedCategories,
          variants: mappedVariants,
          formats: mappedFormats,
          voices: mappedVoices,
          presets: mappedPresets,
          defaults: catData.defaults,
        });
      } catch {
        // Mantiene fallback seguro si no hay conexión
      }
    }

    void loadBackendCatalog();
    return () => {
      cancelled = true;
    };
  }, [lang, normalizedPlan]);

  const updateDraft = useCallback(
    (updater: (prev: DraftWithOptions) => DraftWithOptions) => {
      setWizardState((prev) => {
        const nextDraft = sanitizeDraftForPolicy(
          updater(prev.draft as DraftWithOptions),
          normalizedPlan,
          lang,
          remoteCatalog
        );
        const nextState: PersistedWizardState = {
          ...prev,
          draft: nextDraft,
          updatedAt: Date.now(),
        };
        saveWizardState(nextState);
        return nextState;
      });
      setValidationError("");
    },
    [lang, normalizedPlan, remoteCatalog]
  );

  useEffect(() => {
    setWizardState((prev) => {
      const sanitized = sanitizeDraftForPolicy(
        prev.draft as DraftWithOptions,
        normalizedPlan,
        lang,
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
  }, [lang, normalizedPlan, remoteCatalog]);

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
      const hasRemoteVariants = Boolean(remoteCatalog?.variants?.length);
      const hasRemoteFormats = Boolean(remoteCatalog?.formats?.length);

      updateDraft((prev) => {
        const targetCategoryId = matchedCategory?.id || prev.categoryId;
        const firstVariant =
          activeVariants.find(
            (v) =>
              v.basePreset === presetId &&
              isVariantEnabledForCatalog(
                v,
                planPolicy.variants,
                hasRemoteVariants
              )
          ) ||
          activeVariants.find(
            (v) =>
              v.id === matchedCategory?.defaultVariantId &&
              isVariantEnabledForCatalog(
                v,
                planPolicy.variants,
                hasRemoteVariants
              )
          ) ||
          activeVariants.find(
            (v) =>
              v.categoryId === targetCategoryId &&
              isVariantEnabledForCatalog(
                v,
                planPolicy.variants,
                hasRemoteVariants
              )
          ) ||
          activeVariants.find((v) => v.basePreset === presetId);

        const suggestedFmt = activeFormats.find(
          (f) => f.id === firstVariant?.suggestedVisualStyle
        );
        const nextStyle =
          suggestedFmt &&
          isFormatEnabledForCatalog(
            suggestedFmt,
            planPolicy.styleFormats,
            hasRemoteFormats
          )
            ? suggestedFmt.id
            : prev.visualFormatId;

        return {
          ...prev,
          categoryId: firstVariant?.categoryId || targetCategoryId,
          presetVariant: firstVariant?.id ?? prev.presetVariant,
          presetId,
          visualFormatId: nextStyle,
        };
      });
    },
    [
      activeCategories,
      activeFormats,
      activeVariants,
      planPolicy.styleFormats,
      planPolicy.variants,
      remoteCatalog?.formats?.length,
      remoteCatalog?.variants?.length,
      updateDraft,
    ]
  );

  const handleVariantSelect = useCallback(
    (variantId: string) => {
      const varDef = activeVariants.find((v) => v.id === variantId);
      if (!varDef) return;
      const hasRemoteFormats = Boolean(remoteCatalog?.formats?.length);

      updateDraft((prev) => {
        const suggestedFmt = activeFormats.find(
          (f) => f.id === varDef.suggestedVisualStyle
        );
        const suggestedAllowed =
          suggestedFmt &&
          isFormatEnabledForCatalog(
            suggestedFmt,
            planPolicy.styleFormats,
            hasRemoteFormats
          );

        return {
          ...prev,
          categoryId: varDef.categoryId,
          presetVariant: varDef.id,
          presetId: varDef.basePreset,
          visualFormatId: suggestedAllowed
            ? varDef.suggestedVisualStyle
            : prev.visualFormatId,
        };
      });
    },
    [
      activeFormats,
      activeVariants,
      planPolicy.styleFormats,
      remoteCatalog?.formats?.length,
      updateDraft,
    ]
  );

  const startGenerationFlow = useCallback(
    async (draftToRun: DraftWithOptions) => {
      const trimmedPrompt = draftToRun.prompt.trim();
      if (!trimmedPrompt) {
        setValidationError(
          lang === "es"
            ? "El campo de idea o guion es obligatorio para generar el video."
            : "Idea or script content is required to generate the video."
        );
        return;
      }

      setIsProcessing(true);
      setValidationError("");

      const jobId = `job_${Date.now()}`;
      const videoTitle =
        trimmedPrompt.slice(0, 48) ||
        (lang === "es" ? "Video Studio Lite" : "Studio Lite Video");
      const resolvedResolution: ResolutionOption =
        draftToRun.resolution &&
        planPolicy.allowedResolutions.includes(draftToRun.resolution)
          ? draftToRun.resolution
          : planPolicy.defaultResolution || "720p";

      const chosenVoice =
        activeVoices.find((v) => v.id === draftToRun.voice) ||
        activeVoices.find((v) => v.language === lang && v.tier === "free") ||
        activeVoices[0];

      const subtitlesEnabled =
        typeof draftToRun.subtitlesEnabled === "boolean"
          ? draftToRun.subtitlesEnabled
          : planPolicy.allowSubtitles;

      const resolvedSubtitleStyle =
        planPolicy.subtitleMode === "preset_styled" && subtitlesEnabled
          ? draftToRun.subtitleStyle || "auto"
          : "auto";

      const resolvedMediaMode: WizardMediaMode =
        draftToRun.mediaMode || "motion";
      const resolvedNarrationMode: WizardNarrationMode =
        draftToRun.narrationMode || "hook_and_cta";
      const trimmedCustomHook =
        resolvedNarrationMode === "custom"
          ? String(draftToRun.customNarrationHook || "").trim()
          : "";
      const trimmedCustomOutroCta =
        resolvedNarrationMode === "custom"
          ? String(draftToRun.customOutroCta || "").trim()
          : "";

      try {
        const token = localStorage.getItem("cempa_token");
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
        if (token) {
          headers.Authorization = `Bearer ${token}`;
        }

        const includeNativeAudio = false;
        const isShortVideoClipsMode =
          (resolvedMediaMode as string) === "short_video_clips";

        const masterPayload = {
          jobId,
          userId,
          email,
          title: videoTitle,
          product: "studio_lite",
          language: lang,
          prompt: trimmedPrompt,
          mode: draftToRun.mode,
          category: draftToRun.categoryId,
          preset: draftToRun.presetId,
          presetVariant: draftToRun.presetVariant,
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
          voice: chosenVoice?.id || draftToRun.voice,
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
            presetVariant: draftToRun.presetVariant,
            narrationMode: resolvedNarrationMode,
            customNarrationHook: trimmedCustomHook,
            customOutroCta: trimmedCustomOutroCta,
            targetDurationSeconds: draftToRun.durationSec,
            language: lang,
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
            presetVariant: draftToRun.presetVariant,
            visualStyle: draftToRun.visualFormatId,
            narrationMode: resolvedNarrationMode,
            customNarrationHook: trimmedCustomHook,
            customOutroCta: trimmedCustomOutroCta,
            language: lang,
          },
          videoConfig: {
            category: draftToRun.categoryId,
            preset: draftToRun.presetId,
            presetVariant: draftToRun.presetVariant,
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
              useShortVideoClipsService: isShortVideoClipsMode,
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
            key: chosenVoice?.id || draftToRun.voice,
            voiceKey: chosenVoice?.id || draftToRun.voice,
            voiceId: chosenVoice?.voiceId || "",
            voiceName: chosenVoice?.voiceName || draftToRun.voice,
            language: chosenVoice?.language || lang,
          },
        };

        const response = await fetch(`${API_BASE_URL}${PIPELINE_ENDPOINT}`, {
          method: "POST",
          headers,
          body: JSON.stringify(masterPayload),
        });

        const data = await response.json().catch(() => ({}));

        if (!response.ok || data?.success === false) {
          setIsProcessing(false);
          setValidationError(
            data?.error ||
              data?.details ||
              data?.message ||
              (lang === "es"
                ? "No se pudo completar la generación del video en el pipeline."
                : "Could not complete video generation in the pipeline.")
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

        clearWizardStorage();
        const freshInitial = createInitialWizardState("");
        const resetState: PersistedWizardState = {
          ...freshInitial,
          draft: sanitizeDraftForPolicy(
            {
              ...freshInitial.draft,
              currentStep: 1,
              prompt: "",
              subtitlesEnabled: true,
              subtitleStyle: "auto",
            } as DraftWithOptions,
            normalizedPlan,
            lang,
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
          voice: chosenVoice?.id || draftToRun.voice,
          subtitlesEnabled,
          subtitleStyle: resolvedSubtitleStyle,
          creditsRemaining: updatedCredits,
        });
      } catch (err) {
        console.error("Error connecting Wizard to pipeline backend:", err);
        setIsProcessing(false);
        setValidationError(
          lang === "es"
            ? "Error de conexión con el servidor del pipeline. Verifica que el backend esté activo."
            : "Connection error with the pipeline server. Make sure the backend is running."
        );
      }
    },
    [
      activeVoices,
      lang,
      normalizedPlan,
      onGenerationCompleted,
      planPolicy.allowSubtitles,
      planPolicy.allowedResolutions,
      planPolicy.defaultResolution,
      planPolicy.subtitleMode,
      remoteCatalog,
      user,
    ]
  );

  useEffect(() => {
    if (
      isAuthenticated &&
      wizardState.pendingGenerateAfterAuth &&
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
  }, [isAuthenticated, isProcessing, startGenerationFlow, wizardState]);

  const currentStep = wizardState.draft.currentStep;

  const handleStepSelect = (targetStep: WizardStepNumber) => {
    if (targetStep <= currentStep) {
      setValidationError("");
      updateDraft((prev) => ({ ...prev, currentStep: targetStep }));
    }
  };

  const handleBack = () => {
    setValidationError("");
    if (currentStep > 1) {
      const prevStep = (currentStep - 1) as WizardStepNumber;
      updateDraft((prev) => ({ ...prev, currentStep: prevStep }));
    } else {
      onBackToDashboard?.();
    }
  };

  const handleNextOrGenerate = () => {
    if (currentStep === 1 && !wizardState.draft.prompt.trim()) {
      setValidationError(
        lang === "es"
          ? "Escribe una idea o guion breve antes de pasar al Paso 2."
          : "Enter a brief idea or script before moving to Step 2."
      );
      return;
    }

    if (currentStep < 5) {
      setValidationError("");
      const nextStep = (currentStep + 1) as WizardStepNumber;
      updateDraft((prev) => ({ ...prev, currentStep: nextStep }));
      return;
    }

    if (!wizardState.draft.prompt.trim()) {
      setValidationError(
        lang === "es"
          ? "El contenido (idea o guion) es obligatorio en el Paso 1 antes de generar."
          : "Content (idea or script) is required in Step 1 before generating."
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
      setValidationError(
        lang === "es"
          ? "Debes aceptar los Términos de Servicio, la Política de Generación de Contenido con IA y la variabilidad de duración y resultados antes de generar."
          : "You must accept the Terms of Service, AI Content Generation Policy, and duration/output variability policy before generating."
      );
      return;
    }

    if (!isAuthenticated) {
      const currentSaved = loadWizardState();
      saveWizardState({
        ...currentSaved,
        draft: wizardState.draft,
        pendingGenerateAfterAuth: true,
        updatedAt: Date.now(),
      });
      onRequireAuth?.(wizardState.draft);
      return;
    }

    void startGenerationFlow(wizardState.draft as DraftWithOptions);
  };

  const selectedCategory =
    activeCategories.find(
      (item) => item.id === wizardState.draft.categoryId
    ) || activeCategories[0];

  const selectedVariant =
    activeVariants.find(
      (item) => item.id === wizardState.draft.presetVariant
    ) || activeVariants[0];

  const selectedPreset =
    activePresets.find((item) => item.id === wizardState.draft.presetId) ||
    activePresets.find((item) => item.id === planPolicy.defaultPresetId) ||
    activePresets[0];

  const selectedFormat =
    activeFormats.find(
      (item) => item.id === wizardState.draft.visualFormatId
    ) ||
    activeFormats.find(
      (item) => item.id === planPolicy.defaultStyleFormatId
    ) ||
    activeFormats[0];

  const selectedVoice =
    activeVoices.find((item) => item.id === wizardState.draft.voice) ||
    activeVoices.find(
      (item) => item.language === lang && item.tier === "free"
    ) ||
    activeVoices[0];

  const draftWithOpts = wizardState.draft as DraftWithOptions;
  const subtitlesEnabled =
    typeof draftWithOpts.subtitlesEnabled === "boolean"
      ? draftWithOpts.subtitlesEnabled
      : true;
  const subtitleStyle = draftWithOpts.subtitleStyle || "auto";
  const canChooseSubtitleStyle = planPolicy.subtitleMode === "preset_styled";

  return (
    <div className={styles.wizardShell}>
      <WizardContainer
        currentStep={currentStep}
        planLabel={planPolicy.label[lang]}
        isProcessing={isProcessing}
        onSelectStep={handleStepSelect}
        onBack={handleBack}
        onNextOrGenerate={handleNextOrGenerate}
      >
        {isProcessing ? (
          <WizardProcessingStep
            draft={wizardState.draft}
            voiceLabel={selectedVoice?.voiceName || wizardState.draft.voice}
            onCancel={() => setIsProcessing(false)}
          />
        ) : (
          <>
            {validationError && (
              <p className={styles.validationBanner} role="alert">
                {validationError}
              </p>
            )}

            {currentStep === 1 && (
              <WizardStep1
                key={`step1-${resetNonce}`}
                mode={wizardState.draft.mode}
                prompt={wizardState.draft.prompt}
                presets={activePresets}
                presetId={wizardState.draft.presetId}
                planTier={normalizedPlan}
                onModeChange={(mode) =>
                  updateDraft((prev) => ({ ...prev, mode }))
                }
                onPromptChange={(prompt) =>
                  updateDraft((prev) => ({ ...prev, prompt }))
                }
                onSelectPreset={handlePresetSelect}
                onLockedScriptMode={() =>
                  setValidationError(
                    lang === "es"
                      ? "El modo guion personalizado requiere un plan superior."
                      : "Custom script mode requires a higher plan."
                  )
                }
              />
            )}

            {currentStep === 2 && (
              <WizardStep2
                categoryId={wizardState.draft.categoryId}
                selectedVariantId={wizardState.draft.presetVariant}
                selectedFormatId={wizardState.draft.visualFormatId}
                planTier={normalizedPlan}
                variants={activeVariants}
                formats={activeFormats}
                onSelectVariant={handleVariantSelect}
                onSelectFormat={(visualFormatId) =>
                  updateDraft((prev) => ({ ...prev, visualFormatId }))
                }
              />
            )}

            {currentStep === 3 && (
              <WizardStep3
                narrationMode={wizardState.draft.narrationMode}
                customNarrationHook={wizardState.draft.customNarrationHook}
                customOutroCta={wizardState.draft.customOutroCta}
                aspectRatio={wizardState.draft.aspectRatio}
                durationSec={wizardState.draft.durationSec}
                planTier={normalizedPlan}
                onNarrationModeChange={(narrationMode) =>
                  updateDraft((prev) => ({ ...prev, narrationMode }))
                }
                onCustomNarrationHookChange={(customNarrationHook) =>
                  updateDraft((prev) => ({ ...prev, customNarrationHook }))
                }
                onCustomOutroCtaChange={(customOutroCta) =>
                  updateDraft((prev) => ({ ...prev, customOutroCta }))
                }
                onAspectRatioChange={(aspectRatio) =>
                  updateDraft((prev) => ({ ...prev, aspectRatio }))
                }
                onDurationChange={(durationSec) =>
                  updateDraft((prev) => ({ ...prev, durationSec }))
                }
                mediaMode={wizardState.draft.mediaMode || "motion"}
                onMediaModeChange={(mediaMode) =>
                  updateDraft((prev) => ({ ...prev, mediaMode }))
                }
              />
            )}

            {currentStep === 4 && (
              <WizardStep4
                voice={wizardState.draft.voice}
                planTier={normalizedPlan}
                promptText={wizardState.draft.prompt}
                subtitlesEnabled={subtitlesEnabled}
                subtitleStyle={subtitleStyle}
                canChooseSubtitleStyle={canChooseSubtitleStyle}
                subtitleStyles={SUBTITLE_STYLE_OPTIONS}
                voices={activeVoices}
                onVoiceChange={(voice) =>
                  updateDraft((prev) => ({ ...prev, voice }))
                }
                onSubtitlesEnabledChange={(enabled) =>
                  updateDraft((prev) => ({
                    ...prev,
                    subtitlesEnabled: enabled,
                    subtitleStyle: enabled
                      ? prev.subtitleStyle || "auto"
                      : "auto",
                  }))
                }
                onSubtitleStyleChange={(styleId) =>
                  updateDraft((prev) => ({
                    ...prev,
                    subtitleStyle: canChooseSubtitleStyle ? styleId : "auto",
                  }))
                }
              />
            )}

            {currentStep === 5 && (
              <WizardStep5
                draft={wizardState.draft}
                categoryLabel={selectedCategory?.label[lang] || ""}
                variantLabel={selectedVariant?.label[lang] || ""}
                presetLabel={selectedPreset?.label[lang] || ""}
                visualFormatLabel={selectedFormat?.label[lang] || ""}
                subtitlesEnabled={subtitlesEnabled}
                subtitleStyle={subtitleStyle}
                canChooseSubtitleStyle={canChooseSubtitleStyle}
                planTier={normalizedPlan}
                isAuthenticated={isAuthenticated}
                acceptedTerms={acceptedTerms}
                acceptedAiDisclaimer={acceptedAiDisclaimer}
                showTermsError={showTermsError}
                showAiDisclaimerError={showAiDisclaimerError}
                onAcceptedTermsChange={(checked) => {
                  setAcceptedTerms(checked);
                  if (checked) {
                    setShowTermsError(false);
                    if (acceptedAiDisclaimer) {
                      setValidationError("");
                    }
                  }
                }}
                onAcceptedAiDisclaimerChange={(checked) => {
                  setAcceptedAiDisclaimer(checked);
                  if (checked) {
                    setShowAiDisclaimerError(false);
                    if (acceptedTerms) {
                      setValidationError("");
                    }
                  }
                }}
                onOpenLegalDoc={(docType) => {
                  setTermsModalType(docType);
                  setIsTermsModalOpen(true);
                }}
                onJumpToStep={(step) =>
                  updateDraft((prev) => ({ ...prev, currentStep: step }))
                }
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
          if (acceptedAiDisclaimer) {
            setValidationError("");
          }
        }}
      />
    </div>
  );
}

export { StudioLiteWorkspaceWizard };
export default StudioLiteWorkspaceWizard;
