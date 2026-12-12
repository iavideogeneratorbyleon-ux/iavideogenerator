import {
  createContext,
  useContext,
  useState,
  useMemo,
  useEffect,
  type ReactNode
} from 'react';
import { type AspectRatio, type PresetKey } from '../config/presets';
import { type VisualStyleKey } from '../config/visualStyles';
import { PLAN_POLICIES } from '../config/plans';
import { usePlan } from './PlanContext';
import { useLanguage } from './LanguageContext';
import {
  useStudioLiteCatalog,
  type StudioLiteCatalogData
} from '../hooks/useStudioLiteCatalog';

export type StudioLiteInputMode = 'idea' | 'script';
export type RenderJobStatus = 'idle' | 'generating' | 'completed' | 'error';

export interface StudioLiteDraft {
  mode: StudioLiteInputMode;
  preset: PresetKey | string;
  presetVariant?: string | null;
  visualStyle: VisualStyleKey | string;
  mediaMode?: string;
  aspectRatio: AspectRatio | string;
  voiceId: string;
  rawContent: string;
  selectedHookId?: string;
  selectedCtaId?: string;
  targetDurationSeconds: number;
  subtitlesEnabled: boolean;
}

interface StudioLiteContextValue {
  draft: StudioLiteDraft;
  updateDraft: (patch: Partial<StudioLiteDraft>) => void;
  resetDraft: () => void;
  jobId: string | null;
  setJobId: (id: string | null) => void;
  status: RenderJobStatus;
  setStatus: (status: RenderJobStatus) => void;
  videoUrl: string | null;
  setVideoUrl: (url: string | null) => void;
  errorMessage: string | null;
  setErrorMessage: (msg: string | null) => void;
  catalog: StudioLiteCatalogData | null;
  catalogLoading: boolean;
  catalogError: string | null;
  refreshCatalog: () => Promise<void>;
}

const DEFAULT_DRAFT: StudioLiteDraft = {
  mode: 'idea',
  preset: 'cinematic',
  presetVariant: null,
  visualStyle: 'cinematic_film',
  mediaMode: 'static_only',
  aspectRatio: '9:16',
  voiceId: 'en_voice_1',
  rawContent: '',
  targetDurationSeconds: PLAN_POLICIES.free_trial.defaultDurationSeconds,
  subtitlesEnabled: true
};

const StudioLiteContext = createContext<StudioLiteContextValue | undefined>(undefined);

export function StudioLiteProvider({ children }: { children: ReactNode }) {
  const { userPlan } = usePlan();
  const { language } = useLanguage();
  const {
    catalog,
    loading: catalogLoading,
    error: catalogError,
    refreshCatalog
  } = useStudioLiteCatalog(userPlan, language);

  const [draft, setDraft] = useState<StudioLiteDraft>(DEFAULT_DRAFT);
  const [jobId, setJobId] = useState<string | null>(null);
  const [status, setStatus] = useState<RenderJobStatus>('idle');
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Alinea selecciones del borrador cuando cambia el catálogo por plan o idioma
  useEffect(() => {
    if (!catalog) return;

    setDraft((prev) => {
      const nextPatch: Partial<StudioLiteDraft> = {};

      const activePreset = catalog.presets.find((p) => p.key === prev.preset);
      if (!activePreset || !activePreset.availableForPlan) {
        nextPatch.preset = catalog.defaults.preset;
      }

      if (prev.presetVariant) {
        const activeVariant = catalog.presetVariants.find(
          (v) => v.key === prev.presetVariant
        );
        if (!activeVariant || !activeVariant.availableForPlan) {
          nextPatch.presetVariant = catalog.defaults.presetVariant;
        }
      }

      const activeStyle = catalog.visualFormats.visualStyles.find(
        (s) => s.key === prev.visualStyle
      );
      if (!activeStyle || !activeStyle.availableForPlan) {
        nextPatch.visualStyle = catalog.defaults.visualStyle;
      }

      if (prev.mediaMode) {
        const activeMode = catalog.visualFormats.mediaModes.find(
          (m) => m.key === prev.mediaMode
        );
        if (!activeMode || !activeMode.availableForPlan) {
          nextPatch.mediaMode = catalog.defaults.mediaMode;
        }
      }

      const activeVoice = catalog.voices.find(
        (v) => v.key === prev.voiceId || v.id === prev.voiceId
      );
      if (!activeVoice || !activeVoice.availableForPlan) {
        const firstAvailableVoice =
          catalog.voices.find((v) => v.availableForPlan) || catalog.voices[0];
        if (firstAvailableVoice) {
          nextPatch.voiceId = firstAvailableVoice.key;
        }
      }

      if (Object.keys(nextPatch).length === 0) return prev;
      return { ...prev, ...nextPatch };
    });
  }, [catalog]);

  const updateDraft = (patch: Partial<StudioLiteDraft>) => {
    setDraft((prev) => ({ ...prev, ...patch }));
  };

  const resetDraft = () => {
    setDraft({
      ...DEFAULT_DRAFT,
      ...(catalog?.defaults
        ? {
            preset: catalog.defaults.preset,
            presetVariant: catalog.defaults.presetVariant,
            visualStyle: catalog.defaults.visualStyle,
            mediaMode: catalog.defaults.mediaMode,
            aspectRatio: catalog.defaults.aspectRatio as AspectRatio,
            targetDurationSeconds: catalog.defaults.durationSeconds
          }
        : {})
    });
    setJobId(null);
    setStatus('idle');
    setVideoUrl(null);
    setErrorMessage(null);
  };

  const value = useMemo(
    () => ({
      draft,
      updateDraft,
      resetDraft,
      jobId,
      setJobId,
      status,
      setStatus,
      videoUrl,
      setVideoUrl,
      errorMessage,
      setErrorMessage,
      catalog,
      catalogLoading,
      catalogError,
      refreshCatalog
    }),
    [
      draft,
      jobId,
      status,
      videoUrl,
      errorMessage,
      catalog,
      catalogLoading,
      catalogError,
      refreshCatalog
    ]
  );

  return <StudioLiteContext.Provider value={value}>{children}</StudioLiteContext.Provider>;
}

export function useStudioLite() {
  const ctx = useContext(StudioLiteContext);
  if (!ctx) throw new Error('useStudioLite must be used within StudioLiteProvider');
  return ctx;
}
