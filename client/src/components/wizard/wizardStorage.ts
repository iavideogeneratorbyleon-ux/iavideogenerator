//wizardStorage
import { isProductionLanguage, type ProductionLanguage } from '../../types/common';
import narrationModes from '../../../../server/config/studioLiteNarrationModes.json';
import studioLiteVisualFormats from '../../../../server/config/studioLiteVisualFormats.json';
import { type WizardStepNumber } from './studioLiteWizardPresentation';
import {
  type AllowedDurationSec,
  type PlanTier,
  type WizardInputMode,
  type WizardMediaMode,
  type WizardNarrationMode,
} from './wizardPlanConfig';

export type WizardAspectRatio = '16:9' | '9:16' | '1:1';
export type {
  PlanTier,
  AllowedDurationSec,
  WizardInputMode,
  WizardMediaMode,
  WizardNarrationMode,
};

export interface StudioLiteDraft {
  currentStep: WizardStepNumber;
  contentLanguage?: ProductionLanguage;
  mode: WizardInputMode;
  prompt: string;
  categoryId: string;
  presetVariant: string | null;
  presetId: string;
  visualFormatId: string;
  visualFormatConfirmed?: boolean;
  narrationMode: string;
  customNarrationHook: string;
  customOutroCta: string;
  aspectRatio: WizardAspectRatio;
  voice: string;
  durationSec: number;
  subtitlesEnabled?: boolean;
  subtitleStyle?: string;
  mediaMode?: string;
  musicKey?: string;
}

export interface PersistedWizardState {
  draft: StudioLiteDraft;
  pendingGenerateAfterAuth: boolean;
  updatedAt: number;
}

const STORAGE_KEY = 'cempa_studio_lite_wizard_v2';
const visualFormatAliases = studioLiteVisualFormats.aliases;

export const DEFAULT_WIZARD_DRAFT: StudioLiteDraft = {
  currentStep: 1,
  mode: 'idea',
  prompt: '',
  categoryId: 'educational_and_explanatory',
  presetVariant: null,
  presetId: 'educational',
  visualFormatId: 'minimalist_flat',
  narrationMode: 'hook_and_cta',
  customNarrationHook: '',
  customOutroCta: '',
  aspectRatio: '9:16',
  voice: '',
  durationSec: 30,
  subtitlesEnabled: true,
  subtitleStyle: 'auto',
};

function normalizeDraftMode(rawMode: unknown): WizardInputMode {
  if (rawMode === 'custom_script' || rawMode === 'script') {
    return 'custom_script';
  }
  return 'idea';
}

function normalizeNarrationMode(value: unknown): string {
  if (value == null) return DEFAULT_WIZARD_DRAFT.narrationMode;
  if (typeof value !== 'string') return '';
  const key = value.trim().toLowerCase();
  return Object.entries(narrationModes).find(([mode, aliases]) =>
    mode === key || aliases.includes(key))?.[0] ?? value;
}

function normalizeMediaMode(rawMediaMode: unknown): string | undefined {
  if (rawMediaMode == null) return undefined;
  if (rawMediaMode === 'motion') return 'motion_image';
  if (rawMediaMode === 'image_motion' || rawMediaMode === 'stock') return 'static_only';
  return typeof rawMediaMode === 'string' ? rawMediaMode : '';
}

export function normalizeWizardMusicKey(value: unknown): string {
  const key = typeof value === 'string' ? value.trim().toLowerCase() : '';
  if (value == null || key === 'auto_preset') return 'auto_mix';
  return key === 'no_music' ? 'none' : key;
}

export function createInitialWizardState(
  initialPrompt = ''
): PersistedWizardState {
  return {
    draft: {
      ...DEFAULT_WIZARD_DRAFT,
      currentStep: 1,
      prompt: initialPrompt,
    },
    pendingGenerateAfterAuth: false,
    updatedAt: Date.now(),
  };
}

export function loadWizardState(fallbackPrompt = ''): PersistedWizardState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return createInitialWizardState(fallbackPrompt);
    }

    const parsed = JSON.parse(raw) as Partial<PersistedWizardState>;
    const savedFormat = parsed.draft?.visualFormatId;
    const visualFormatId = typeof savedFormat === 'string'
      ? Object.hasOwn(visualFormatAliases, savedFormat)
        ? visualFormatAliases[savedFormat as keyof typeof visualFormatAliases]
        : savedFormat
      : savedFormat == null ? DEFAULT_WIZARD_DRAFT.visualFormatId : '';
    const mergedDraft: StudioLiteDraft = {
      ...DEFAULT_WIZARD_DRAFT,
      ...(parsed.draft ?? {}),
      visualFormatId,
      voice: typeof parsed.draft?.voice === 'string' ? parsed.draft.voice : '',
      visualFormatConfirmed: parsed.draft?.visualFormatConfirmed === true,
      presetVariant: null,
      contentLanguage: isProductionLanguage(parsed.draft?.contentLanguage)
        ? parsed.draft.contentLanguage
        : undefined,
      mode: normalizeDraftMode(parsed.draft?.mode),
      narrationMode: normalizeNarrationMode(parsed.draft?.narrationMode),
      mediaMode: normalizeMediaMode(parsed.draft?.mediaMode),
      musicKey: normalizeWizardMusicKey(parsed.draft?.musicKey),
      customNarrationHook:
        typeof parsed.draft?.customNarrationHook === 'string'
          ? parsed.draft.customNarrationHook
          : '',
      customOutroCta:
        typeof parsed.draft?.customOutroCta === 'string'
          ? parsed.draft.customOutroCta
          : '',
      currentStep: (parsed.draft?.currentStep as WizardStepNumber) || 1,
      prompt:
        fallbackPrompt && !parsed.draft?.prompt
          ? fallbackPrompt
          : parsed.draft?.prompt ?? fallbackPrompt,
    };

    return {
      draft: mergedDraft,
      pendingGenerateAfterAuth: Boolean(parsed.pendingGenerateAfterAuth),
      updatedAt:
        typeof parsed.updatedAt === 'number' ? parsed.updatedAt : Date.now(),
    };
  } catch {
    return createInitialWizardState(fallbackPrompt);
  }
}

export function saveWizardState(state: PersistedWizardState): void {
  try {
    const payload: PersistedWizardState = {
      ...state,
      draft: {
        ...state.draft,
        presetVariant: null,
        mode: normalizeDraftMode(state.draft.mode),
        narrationMode: normalizeNarrationMode(state.draft.narrationMode),
        mediaMode: normalizeMediaMode(state.draft.mediaMode),
      },
      updatedAt: Date.now(),
    };
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignorar errores de almacenamiento
  }
}

export function clearWizardStorage(): void {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignorar errores de almacenamiento
  }
}
