import { useState, useEffect, useCallback } from 'react';
import { type PlanKey } from '../config/plans';
import { type AppLanguage } from '../context/LanguageContext';
import { type PresetKey } from '../config/presets';
import { type VisualStyleKey } from '../config/visualStyles';


export interface StudioLiteCatalogPreset {
  key: PresetKey | string;
  order: number;
  label: string;
  enabled: boolean;
  trending: boolean;
  isNew: boolean;
  availableForPlan: boolean;
}

export interface StudioLiteCatalogCategory {
  key: string;
  label: string;
  basePreset: string;
  description: string;
  trending: boolean;
  isNew: boolean;
  defaultVariant: string | null;
  subPresets: string[];
}

export interface StudioLiteCatalogVariant {
  key: string;
  label: string;
  category: string;
  basePreset: string;
  visualStyle: VisualStyleKey | string | null;
  motion: string | null;
  enabled: boolean;
  trending: boolean;
  isNew: boolean;
  availableForPlan: boolean;
}

export interface StudioLiteCatalogVoice {
  key: string;
  id: string;
  name: string;
  voiceName: string;
  language: AppLanguage;
  profile: string;
  tier: 'free' | 'pro' | string;
  accent: string;
  trending: boolean;
  isNew: boolean;
  availableForPlan: boolean;
}

export interface StudioLiteCatalogVisualFormats {
  aspectRatios: Array<{
    aspectRatio: string;
    availableForPlan: boolean;
    resolutions: Array<{
      resolution: string;
      width: number;
      height: number;
      availableForPlan: boolean;
    }>;
  }>;
  visualStyles: Array<{
    key: VisualStyleKey | string;
    label: string;
    allowTextInImage: boolean;
    trending: boolean;
    isNew: boolean;
    availableForPlan: boolean;
  }>;
  mediaModes: Array<{
    key: string;
    trending: boolean;
    isNew: boolean;
    availableForPlan: boolean;
  }>;
}

export interface StudioLiteCatalogData {
  product: 'studio_lite';
  plan: PlanKey | string;
  language: AppLanguage;
  defaults: {
    preset: string;
    presetVariant: string | null;
    visualStyle: string;
    mediaMode: string;
    aspectRatio: string;
    resolution: string;
    durationSeconds: number;
    allowedDurationsSec: number[];
  };
  presets: StudioLiteCatalogPreset[];
  categories: StudioLiteCatalogCategory[];
  presetVariants: StudioLiteCatalogVariant[];
  visualFormats: StudioLiteCatalogVisualFormats;
  voices: StudioLiteCatalogVoice[];
}

export function useStudioLiteCatalog(
  plan: PlanKey | string,
  language: AppLanguage,
  options?: { includeDisabled?: boolean }
) {
  const [catalog, setCatalog] = useState<StudioLiteCatalogData | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  
  const includeDisabled = Boolean(options?.includeDisabled);
  
  const fetchCatalog = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      
      const params = new URLSearchParams({
        plan: String(plan || 'free_trial'),
        language: String(language || 'es'),
        includeDisabled: String(includeDisabled)
      });
      const res = await fetch(`/api/studio-lite/catalog?${params.toString()}`);
      if (!res.ok) {
        throw new Error(`Error ${res.status} al cargar el catálogo de Studio Lite`);
      }
      const data = await res.json();
      console.log(data)
      if (!data?.success || !data?.catalog) {
        throw new Error(data?.error || 'Respuesta inválida del catálogo');
      }
      setCatalog(data.catalog);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Error al obtener catálogo');
    } finally {
      setLoading(false);
    }
  }, [plan, language, includeDisabled]);

  useEffect(() => {
    fetchCatalog();
  }, [fetchCatalog]);

  return {
    catalog,
    presets: catalog?.presets ?? [],
    categories: catalog?.categories ?? [],
    presetVariants: catalog?.presetVariants ?? [],
    visualFormats: catalog?.visualFormats ?? {
      aspectRatios: [],
      visualStyles: [],
      mediaModes: []
    },
    voices: catalog?.voices ?? [],
    defaults: catalog?.defaults ?? null,
    loading,
    error,
    refreshCatalog: fetchCatalog
  };
}
