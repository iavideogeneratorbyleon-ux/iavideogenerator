import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "../../hooks/useTranslations";
import { InfoPopover } from "../ui/InfoPopover/InfoPopover";
import { type SubtitleStyleOptionItem } from "./StudioLiteWorkspaceWizard";
import {
  getPlanWizardPolicy,
  type PlanTier,
  type WizardMediaMode,
  type WizardPlanKey,
} from "./wizardPlanConfig";
import step4Styles from "./WizardStep4.module.css";
import styles from "./WizardStep3.module.css";

export type WizardStep3ErrorField = "mediaMode" | "subtitleStyle" | null;

export interface CatalogMediaModeOption {
  id: WizardMediaMode;
  badge: { en: string; es: string };
  label: { en: string; es: string };
  description: { en: string; es: string };
  requiresPaidPlan?: boolean;
  trending?: boolean;
  isNew?: boolean;
  availableForPlan?: boolean;
}

export interface CatalogSubtitleStyleOption extends SubtitleStyleOptionItem {
  trending?: boolean;
  isNew?: boolean;
  availableForPlan?: boolean;
  recommendedFormats?: string[];
  rgba?: [number, number, number, number];
  outlineRgba?: [number, number, number, number];
  boxRgba?: [number, number, number, number];
  showBox?: boolean;
  bottomRatio9x16?: number;
  bottomRatioDefault?: number;
}

interface WizardStep3Props {
  planTier: PlanTier;
  presetId?: string;
  visualFormatId?: string;
  mediaMode?: WizardMediaMode;
  mediaModeOptions?: CatalogMediaModeOption[];
  subtitlesEnabled: boolean;
  subtitleStyle: string;
  canChooseSubtitleStyle: boolean;
  subtitleStyles: CatalogSubtitleStyleOption[];
  errorField?: WizardStep3ErrorField;
  errorNonce?: number;
  onMediaModeChange?: (mode: WizardMediaMode) => void;
  onSubtitlesEnabledChange: (enabled: boolean) => void;
  onSubtitleStyleChange: (styleId: string) => void;
}

export const MEDIA_MODE_OPTIONS: CatalogMediaModeOption[] = [
  {
    id: "image_motion",
    badge: { en: "Image + Motion", es: "Imagen + Paneo" },
    label: { en: "Image + Camera Motion", es: "Imagen con Movimiento" },
    description: {
      en: "High-detail images with smooth camera motion.",
      es: "Imágenes detalladas con movimiento fluido de cámara.",
    },
    requiresPaidPlan: false,
  },
  {
    id: "motion",
    badge: { en: "Motion", es: "Movimiento" },
    label: { en: "Motion Scenes", es: "Escenas con Movimiento" },
    description: {
      en: "Animated scene motion without native clip audio.",
      es: "Escenas con movimiento sin audio nativo en los clips.",
    },
    requiresPaidPlan: true,
  },
  {
    id: "short_video_clips",
    badge: { en: "Clips", es: "Clips Cortos" },
    label: { en: "Short Video Clips Only", es: "Solo Video Clips Cortos" },
    description: {
      en: "Generates short video clips per scene instead of static or motion images.",
      es: "Genera clips de video cortos por escena en lugar de imágenes estáticas o con movimiento.",
    },
    requiresPaidPlan: true,
  },
];

export const isMediaModeLockedForPlan = (
  modeId: WizardMediaMode,
  planKey: PlanTier | WizardPlanKey,
  catalogAvailable?: boolean
): boolean => {
  if (typeof catalogAvailable === "boolean" && !catalogAvailable) {
    return true;
  }
  if (planKey !== "free_trial") return false;
  return modeId !== "image_motion";
};

const NO_SUBTITLES_OPTION: CatalogSubtitleStyleOption = {
  id: "none",
  label: { en: "No Subtitles", es: "Sin subtítulos" },
  description: {
    en: "Render the video cleanly without burning on-screen captions.",
    es: "Genera el video sin incrustar subtítulos en pantalla.",
  },
  fontFamily: "Inter",
};

const PRESET_SUBTITLE_FALLBACK: Record<string, CatalogSubtitleStyleOption[]> = {
  default: [
    {
      id: "default_clean",
      label: { en: "Clean White", es: "Blanco Limpio" },
      description: {
        en: "Crisp white sans-serif with dark border.",
        es: "Sans-serif blanco con borde oscuro.",
      },
      fontFamily: "Inter",
      rgba: [248, 246, 242, 255],
      outlineRgba: [10, 10, 12, 245],
      boxRgba: [10, 10, 12, 0],
      showBox: false,
    },
    {
      id: "default_box",
      label: { en: "Slate Box", es: "Caja Pizarra" },
      description: {
        en: "Dark translucent pill for clear reading.",
        es: "Fondo oscuro semitranslúcido.",
      },
      fontFamily: "Inter",
      rgba: [255, 255, 255, 255],
      outlineRgba: [15, 23, 42, 220],
      boxRgba: [15, 23, 42, 210],
      showBox: true,
    },
    {
      id: "default_amber",
      label: { en: "Warm Amber", es: "Ámbar Cálido" },
      description: {
        en: "Soft amber tint with dark shadow.",
        es: "Tono ámbar suave con sombra.",
      },
      fontFamily: "Georgia",
      rgba: [251, 191, 36, 255],
      outlineRgba: [24, 16, 10, 250],
      boxRgba: [24, 16, 10, 0],
      showBox: false,
    },
  ],
  cinematic: [
    {
      id: "cinematic_ivory",
      label: { en: "Ivory Film", es: "Marfil Cine" },
      description: {
        en: "Refined ivory serif for cinema framing.",
        es: "Serifa marfil para encuadre de cine.",
      },
      fontFamily: "Georgia",
      rgba: [244, 241, 234, 255],
      outlineRgba: [8, 8, 12, 250],
      boxRgba: [8, 8, 12, 0],
      showBox: false,
    },
    {
      id: "cinematic_gold",
      label: { en: "Golden Hour", es: "Hora Dorada" },
      description: {
        en: "Warm gold lettering for dramatic arcs.",
        es: "Letras doradas para escenas dramáticas.",
      },
      fontFamily: "Georgia",
      rgba: [245, 158, 11, 255],
      outlineRgba: [12, 10, 8, 250],
      boxRgba: [12, 10, 8, 0],
      showBox: false,
    },
    {
      id: "cinematic_bar",
      label: { en: "Cinema Strip", es: "Banda de Cine" },
      description: {
        en: "Wide dark bar behind crisp white text.",
        es: "Banda oscura tras texto blanco.",
      },
      fontFamily: "Inter",
      rgba: [248, 250, 252, 255],
      outlineRgba: [5, 5, 8, 240],
      boxRgba: [9, 9, 11, 215],
      showBox: true,
    },
  ],
  educational: [
    {
      id: "educational_pill",
      label: { en: "Study Pill", es: "Tarjeta Didáctica" },
      description: {
        en: "Dark navy card for structured lessons.",
        es: "Tarjeta azul oscura para lecciones.",
      },
      fontFamily: "Inter",
      rgba: [255, 255, 255, 255],
      outlineRgba: [15, 23, 42, 220],
      boxRgba: [30, 41, 59, 220],
      showBox: true,
    },
    {
      id: "educational_cyan",
      label: { en: "Concept Cyan", es: "Concepto Cian" },
      description: {
        en: "Bright sky-cyan for key terms.",
        es: "Cian brillante para términos clave.",
      },
      fontFamily: "Inter",
      rgba: [56, 189, 248, 255],
      outlineRgba: [15, 23, 42, 250],
      boxRgba: [15, 23, 42, 0],
      showBox: false,
    },
    {
      id: "educational_mint",
      label: { en: "Clarity Mint", es: "Menta Didáctica" },
      description: {
        en: "Fresh mint highlight for takeaways.",
        es: "Resalte menta para conclusiones.",
      },
      fontFamily: "Inter",
      rgba: [52, 211, 153, 255],
      outlineRgba: [15, 23, 42, 250],
      boxRgba: [15, 23, 42, 0],
      showBox: false,
    },
  ],
  storytelling: [
    {
      id: "story_chapter",
      label: { en: "Chapter Serif", es: "Capítulo Serif" },
      description: {
        en: "Classic serif for narrative arcs.",
        es: "Serifa clásica para relatos.",
      },
      fontFamily: "Georgia",
      rgba: [250, 245, 235, 255],
      outlineRgba: [15, 12, 10, 250],
      boxRgba: [15, 12, 10, 0],
      showBox: false,
    },
    {
      id: "story_rose",
      label: { en: "Drama Rose", es: "Tono Dramático" },
      description: {
        en: "Warm rose-cream tint for tension.",
        es: "Tono crema rosado para tensión.",
      },
      fontFamily: "Georgia",
      rgba: [253, 164, 175, 255],
      outlineRgba: [20, 10, 15, 250],
      boxRgba: [20, 10, 15, 0],
      showBox: false,
    },
    {
      id: "story_card",
      label: { en: "Narrative Box", es: "Caja de Relato" },
      description: {
        en: "Translucent dark box over scenes.",
        es: "Caja oscura translúcida en escena.",
      },
      fontFamily: "Inter",
      rgba: [255, 255, 255, 255],
      outlineRgba: [10, 10, 14, 230],
      boxRgba: [10, 10, 14, 200],
      showBox: true,
    },
  ],
  animated_entertainment: [
    {
      id: "anim_pop",
      label: { en: "Toon Pop", es: "Pop Animado" },
      description: {
        en: "Bold white captions for characters.",
        es: "Texto blanco firme para personajes.",
      },
      fontFamily: "Inter",
      rgba: [255, 255, 255, 255],
      outlineRgba: [17, 24, 39, 255],
      boxRgba: [17, 24, 39, 0],
      showBox: false,
    },
    {
      id: "anim_yellow",
      label: { en: "Cartoon Yellow", es: "Amarillo Cartoon" },
      description: {
        en: "Bright yellow pop for lively beats.",
        es: "Amarillo vivo para ritmo animado.",
      },
      fontFamily: "Inter",
      rgba: [253, 224, 71, 255],
      outlineRgba: [17, 24, 39, 255],
      boxRgba: [17, 24, 39, 0],
      showBox: false,
    },
    {
      id: "anim_purple_pill",
      label: { en: "Toon Pill", es: "Cápsula Violeta" },
      description: {
        en: "Vibrant violet pill backing.",
        es: "Cápsula violeta vibrante.",
      },
      fontFamily: "Inter",
      rgba: [255, 255, 255, 255],
      outlineRgba: [17, 24, 39, 245],
      boxRgba: [124, 58, 237, 215],
      showBox: true,
    },
  ],
  viral_social: [
    {
      id: "viral_white",
      label: { en: "Viral White", es: "Blanco Viral" },
      description: {
        en: "Punchy white captions for feeds.",
        es: "Texto blanco directo para feeds.",
      },
      fontFamily: "Inter",
      rgba: [255, 255, 255, 255],
      outlineRgba: [9, 9, 11, 255],
      boxRgba: [9, 9, 11, 0],
      showBox: false,
    },
    {
      id: "viral_yellow",
      label: { en: "Hook Yellow", es: "Amarillo Gancho" },
      description: {
        en: "High-retention yellow emphasis.",
        es: "Amarillo de alta retención.",
      },
      fontFamily: "Inter",
      rgba: [250, 204, 21, 255],
      outlineRgba: [9, 9, 11, 255],
      boxRgba: [9, 9, 11, 0],
      showBox: false,
    },
    {
      id: "viral_orange_pill",
      label: { en: "Orange Pill", es: "Cápsula Naranja" },
      description: {
        en: "Bold orange highlight box.",
        es: "Caja naranja de alto impacto.",
      },
      fontFamily: "Inter",
      rgba: [255, 255, 255, 255],
      outlineRgba: [9, 9, 11, 245],
      boxRgba: [249, 115, 22, 220],
      showBox: true,
    },
  ],
  motivational: [
    {
      id: "mot_ascent",
      label: { en: "Ascent White", es: "Impulso Blanco" },
      description: {
        en: "Uplifting clear white captions.",
        es: "Subtítulo blanco claro y firme.",
      },
      fontFamily: "Inter",
      rgba: [255, 251, 235, 255],
      outlineRgba: [15, 23, 42, 250],
      boxRgba: [15, 23, 42, 0],
      showBox: false,
    },
    {
      id: "mot_gold",
      label: { en: "Inspire Gold", es: "Dorado Impulso" },
      description: {
        en: "Warm gold for inspiring lines.",
        es: "Dorado cálido para frases clave.",
      },
      fontFamily: "Georgia",
      rgba: [252, 211, 77, 255],
      outlineRgba: [15, 23, 42, 250],
      boxRgba: [15, 23, 42, 0],
      showBox: false,
    },
    {
      id: "mot_box",
      label: { en: "Quote Box", es: "Caja de Frase" },
      description: {
        en: "Dark frame for standout quotes.",
        es: "Marco oscuro para citas.",
      },
      fontFamily: "Inter",
      rgba: [255, 255, 255, 255],
      outlineRgba: [15, 23, 42, 235],
      boxRgba: [15, 23, 42, 200],
      showBox: true,
    },
  ],
  tech_futuristic: [
    {
      id: "tech_cyan",
      label: { en: "Neon Cyan", es: "Neón Cian" },
      description: {
        en: "Electric cyan for tech topics.",
        es: "Cian eléctrico para tecnología.",
      },
      fontFamily: "Inter",
      rgba: [34, 211, 238, 255],
      outlineRgba: [8, 15, 30, 250],
      boxRgba: [8, 15, 30, 190],
      showBox: true,
    },
    {
      id: "tech_violet",
      label: { en: "Cyber Violet", es: "Violeta Cyber" },
      description: {
        en: "Futuristic violet accent.",
        es: "Acento violeta futurista.",
      },
      fontFamily: "Inter",
      rgba: [167, 139, 250, 255],
      outlineRgba: [12, 10, 30, 250],
      boxRgba: [12, 10, 30, 0],
      showBox: false,
    },
    {
      id: "tech_hud",
      label: { en: "HUD Slate", es: "Panel HUD" },
      description: {
        en: "Crisp white text on dark slate.",
        es: "Texto blanco sobre panel oscuro.",
      },
      fontFamily: "Inter",
      rgba: [248, 250, 252, 255],
      outlineRgba: [15, 23, 42, 240],
      boxRgba: [15, 23, 42, 220],
      showBox: true,
    },
  ],
  travel_nature: [
    {
      id: "travel_field",
      label: { en: "Field White", es: "Campo Natural" },
      description: {
        en: "Soft captions for landscapes.",
        es: "Subtítulo suave para paisajes.",
      },
      fontFamily: "Inter",
      rgba: [248, 250, 252, 255],
      outlineRgba: [12, 18, 16, 250],
      boxRgba: [12, 18, 16, 0],
      showBox: false,
    },
    {
      id: "travel_emerald",
      label: { en: "Forest Tint", es: "Tono Bosque" },
      description: {
        en: "Natural mint-green lettering.",
        es: "Letras verdes suaves de campo.",
      },
      fontFamily: "Georgia",
      rgba: [167, 243, 208, 255],
      outlineRgba: [10, 25, 18, 250],
      boxRgba: [10, 25, 18, 0],
      showBox: false,
    },
    {
      id: "travel_pill",
      label: { en: "Scenic Pill", es: "Banda Escénica" },
      description: {
        en: "Backing pill over bright skies.",
        es: "Respaldo sobre cielos claros.",
      },
      fontFamily: "Inter",
      rgba: [255, 255, 255, 255],
      outlineRgba: [15, 23, 42, 235],
      boxRgba: [15, 23, 42, 195],
      showBox: true,
    },
  ],
  corporate_pro: [
    {
      id: "corp_executive",
      label: { en: "Executive Clean", es: "Ejecutivo Limpio" },
      description: {
        en: "Polished white sans-serif.",
        es: "Sans-serif blanco formal.",
      },
      fontFamily: "Inter",
      rgba: [248, 250, 252, 255],
      outlineRgba: [15, 23, 42, 245],
      boxRgba: [15, 23, 42, 0],
      showBox: false,
    },
    {
      id: "corp_bar",
      label: { en: "Corporate Bar", es: "Franja Ejecutiva" },
      description: {
        en: "Structured dark bar for decks.",
        es: "Franja oscura para presentaciones.",
      },
      fontFamily: "Inter",
      rgba: [255, 255, 255, 255],
      outlineRgba: [15, 23, 42, 225],
      boxRgba: [15, 23, 42, 215],
      showBox: true,
    },
    {
      id: "corp_sky",
      label: { en: "Boardroom Blue", es: "Azul Corporativo" },
      description: {
        en: "Subtle ice-blue corporate tone.",
        es: "Tono azul hielo profesional.",
      },
      fontFamily: "Inter",
      rgba: [186, 230, 253, 255],
      outlineRgba: [15, 23, 42, 250],
      boxRgba: [15, 23, 42, 0],
      showBox: false,
    },
  ],
  horror_mystery: [
    {
      id: "horror_shadow",
      label: { en: "Shadow Ash", es: "Ceniza en Sombra" },
      description: {
        en: "Low-key ash captions for mystery.",
        es: "Ceniza tenue para misterio.",
      },
      fontFamily: "Georgia",
      rgba: [203, 213, 225, 255],
      outlineRgba: [5, 5, 8, 255],
      boxRgba: [5, 5, 8, 0],
      showBox: false,
    },
    {
      id: "horror_crimson",
      label: { en: "Crimson Clue", es: "Pista Carmesí" },
      description: {
        en: "Muted crimson for eerie twists.",
        es: "Carmesí tenue para suspenso.",
      },
      fontFamily: "Georgia",
      rgba: [248, 113, 113, 255],
      outlineRgba: [10, 5, 8, 255],
      boxRgba: [10, 5, 8, 0],
      showBox: false,
    },
    {
      id: "horror_dossier",
      label: { en: "Dark Dossier", es: "Expediente Oscuro" },
      description: {
        en: "Dense dark box for true crime.",
        es: "Caja oscura para misterio.",
      },
      fontFamily: "Inter",
      rgba: [248, 250, 252, 255],
      outlineRgba: [5, 5, 8, 250],
      boxRgba: [10, 10, 14, 220],
      showBox: true,
    },
  ],
  humor_comedy: [
    {
      id: "comedy_punch",
      label: { en: "Punchline White", es: "Remate Blanco" },
      description: {
        en: "Snappy white text for jokes.",
        es: "Texto blanco ágil para chistes.",
      },
      fontFamily: "Inter",
      rgba: [255, 255, 255, 255],
      outlineRgba: [17, 24, 39, 255],
      boxRgba: [17, 24, 39, 0],
      showBox: false,
    },
    {
      id: "comedy_yellow",
      label: { en: "Comedy Yellow", es: "Amarillo Cómico" },
      description: {
        en: "Bright yellow for punchlines.",
        es: "Amarillo vivo para remates.",
      },
      fontFamily: "Inter",
      rgba: [250, 204, 21, 255],
      outlineRgba: [17, 24, 39, 255],
      boxRgba: [17, 24, 39, 0],
      showBox: false,
    },
    {
      id: "comedy_amber_pill",
      label: { en: "Sketch Pill", es: "Viñeta Ámbar" },
      description: {
        en: "Playful amber pill for sketches.",
        es: "Cápsula ámbar para humor.",
      },
      fontFamily: "Inter",
      rgba: [255, 255, 255, 255],
      outlineRgba: [17, 24, 39, 245],
      boxRgba: [217, 119, 6, 215],
      showBox: true,
    },
  ],
  biographies: [
    {
      id: "bio_archive",
      label: { en: "Archival Serif", es: "Archivo Serif" },
      description: {
        en: "Classic serif for life stories.",
        es: "Serifa clásica para biografías.",
      },
      fontFamily: "Georgia",
      rgba: [250, 245, 235, 255],
      outlineRgba: [15, 14, 12, 250],
      boxRgba: [15, 14, 12, 0],
      showBox: false,
    },
    {
      id: "bio_sand",
      label: { en: "Era Sand", es: "Arena de Época" },
      description: {
        en: "Warm sand tint for timelines.",
        es: "Tono arena para cronologías.",
      },
      fontFamily: "Georgia",
      rgba: [253, 230, 138, 255],
      outlineRgba: [15, 14, 12, 250],
      boxRgba: [15, 14, 12, 0],
      showBox: false,
    },
    {
      id: "bio_box",
      label: { en: "Milestone Box", es: "Ficha Histórica" },
      description: {
        en: "Dark box for key life dates.",
        es: "Caja oscura para hitos.",
      },
      fontFamily: "Inter",
      rgba: [255, 251, 235, 255],
      outlineRgba: [15, 23, 42, 235],
      boxRgba: [15, 23, 42, 200],
      showBox: true,
    },
  ],
  finance_business: [
    {
      id: "fin_crisp",
      label: { en: "Market Crisp", es: "Mercado Claro" },
      description: {
        en: "Sharp white for finance metrics.",
        es: "Blanco limpio para métricas.",
      },
      fontFamily: "Inter",
      rgba: [248, 250, 252, 255],
      outlineRgba: [15, 23, 42, 250],
      boxRgba: [15, 23, 42, 0],
      showBox: false,
    },
    {
      id: "fin_emerald",
      label: { en: "Growth Emerald", es: "Verde Crecimiento" },
      description: {
        en: "Emerald accent for strategy.",
        es: "Verde esmeralda para finanzas.",
      },
      fontFamily: "Inter",
      rgba: [52, 211, 153, 255],
      outlineRgba: [6, 24, 20, 250],
      boxRgba: [6, 24, 20, 195],
      showBox: true,
    },
    {
      id: "fin_pill",
      label: { en: "Metric Pill", es: "Bloque de Dato" },
      description: {
        en: "Dark pill so figures stand out.",
        es: "Bloque oscuro para cifras.",
      },
      fontFamily: "Inter",
      rgba: [255, 255, 255, 255],
      outlineRgba: [15, 23, 42, 230],
      boxRgba: [15, 23, 42, 215],
      showBox: true,
    },
  ],
  reviews_comparisons: [
    {
      id: "rev_verdict",
      label: { en: "Verdict White", es: "Veredicto Blanco" },
      description: {
        en: "Direct white for comparisons.",
        es: "Blanco directo para reseñas.",
      },
      fontFamily: "Inter",
      rgba: [255, 255, 255, 255],
      outlineRgba: [15, 23, 42, 250],
      boxRgba: [15, 23, 42, 0],
      showBox: false,
    },
    {
      id: "rev_vs_box",
      label: { en: "Comparison Pill", es: "Etiqueta VS" },
      description: {
        en: "Dark pill for pros and cons.",
        es: "Etiqueta oscura para pros/contras.",
      },
      fontFamily: "Inter",
      rgba: [255, 255, 255, 255],
      outlineRgba: [15, 23, 42, 230],
      boxRgba: [15, 23, 42, 215],
      showBox: true,
    },
    {
      id: "rev_amber",
      label: { en: "Top Pick Gold", es: "Selección Ámbar" },
      description: {
        en: "Warm amber for top picks.",
        es: "Ámbar cálido para destacados.",
      },
      fontFamily: "Inter",
      rgba: [251, 191, 36, 255],
      outlineRgba: [15, 23, 42, 250],
      boxRgba: [15, 23, 42, 0],
      showBox: false,
    },
  ],
  minimalist: [
    {
      id: "min_whisper",
      label: { en: "Quiet White", es: "Blanco Sereno" },
      description: {
        en: "Calm, understated white text.",
        es: "Texto blanco sobrio y calmado.",
      },
      fontFamily: "Inter",
      rgba: [248, 250, 252, 255],
      outlineRgba: [15, 23, 42, 225],
      boxRgba: [15, 23, 42, 0],
      showBox: false,
    },
    {
      id: "min_serif",
      label: { en: "Fine Serif", es: "Serifa Sutil" },
      description: {
        en: "Refined serif for quiet scenes.",
        es: "Serifa fina para escenas calmas.",
      },
      fontFamily: "Georgia",
      rgba: [226, 232, 240, 255],
      outlineRgba: [15, 23, 42, 225],
      boxRgba: [15, 23, 42, 0],
      showBox: false,
    },
    {
      id: "min_soft_pill",
      label: { en: "Soft Pill", es: "Cápsula Suave" },
      description: {
        en: "Gentle low-opacity backing.",
        es: "Respaldo suave de baja opacidad.",
      },
      fontFamily: "Inter",
      rgba: [255, 255, 255, 255],
      outlineRgba: [15, 23, 42, 215],
      boxRgba: [15, 23, 42, 165],
      showBox: true,
    },
  ],
};

function rgbaToCss(
  rgba: [number, number, number, number] | undefined,
  fallbackCss: string
): string {
  if (!Array.isArray(rgba) || rgba.length < 3) return fallbackCss;
  const [r, g, b, a = 255] = rgba;
  const alpha =
    a > 1 ? Math.min(1, Math.max(0, a / 255)) : Math.min(1, Math.max(0, a));
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function getPresetSubtitleOptionsForView(
  _subtitleStyles: CatalogSubtitleStyleOption[],
  presetId?: string
): CatalogSubtitleStyleOption[] {
  const normalizedPreset = (presetId || "default")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, "_");

  return (
    PRESET_SUBTITLE_FALLBACK[normalizedPreset] ||
    PRESET_SUBTITLE_FALLBACK.default
  ).slice(0, 3);
}

function WizardStep3({
  planTier,
  presetId = "default",
  visualFormatId,
  mediaMode,
  mediaModeOptions,
  subtitlesEnabled,
  subtitleStyle,
  canChooseSubtitleStyle,
  subtitleStyles,
  errorField = null,
  errorNonce = 0,
  onMediaModeChange,
  onSubtitlesEnabledChange,
  onSubtitleStyleChange,
}: WizardStep3Props) {
  const { language } = useTranslation();
  const isSpanish = language === "es";
  const lang = isSpanish ? "es" : "en";
  const policy = getPlanWizardPolicy(planTier);

  const mediaSectionRef = useRef<HTMLElement | null>(null);
  const subtitlesSectionRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!errorField) return;
    const targetEl =
      errorField === "mediaMode"
        ? mediaSectionRef.current
        : subtitlesSectionRef.current;

    targetEl?.scrollIntoView({
      behavior: "smooth",
      block: "center",
    });
  }, [errorField, errorNonce]);

  const activeMediaModes = mediaModeOptions?.length
    ? mediaModeOptions
    : MEDIA_MODE_OPTIONS;

  const effectiveMediaMode: WizardMediaMode =
    planTier === "free_trial" ? "image_motion" : mediaMode ?? "image_motion";

  const activeModeItem = activeMediaModes.find(
    (item) => item.id === effectiveMediaMode
  );

  const presetStyleOptions = useMemo(
    () => getPresetSubtitleOptionsForView(subtitleStyles, presetId),
    [subtitleStyles, presetId]
  );

  const [selectedPresetStyleId, setSelectedPresetStyleId] = useState<string>(
    () => presetStyleOptions[0]?.id || "default_clean"
  );

  useEffect(() => {
    const firstOptionId = presetStyleOptions[0]?.id || "default_clean";
    if (!subtitleStyle || subtitleStyle === "auto") {
      setSelectedPresetStyleId(firstOptionId);
      return;
    }
    if (subtitleStyle === "none") return;
    const matched = presetStyleOptions.find((item) => item.id === subtitleStyle);
    if (matched) {
      setSelectedPresetStyleId(matched.id);
    } else {
      setSelectedPresetStyleId(firstOptionId);
    }
  }, [presetId, presetStyleOptions, subtitleStyle]);

  const subtitleChoices = useMemo(
    () => [...presetStyleOptions, NO_SUBTITLES_OPTION],
    [presetStyleOptions]
  );

  const activeSubtitleOption = useMemo(() => {
    if (
      !policy.allowSubtitles ||
      !subtitlesEnabled ||
      subtitleStyle === "none"
    ) {
      return NO_SUBTITLES_OPTION;
    }
    return (
      presetStyleOptions.find((item) => item.id === selectedPresetStyleId) ||
      presetStyleOptions[0] ||
      NO_SUBTITLES_OPTION
    );
  }, [
    policy.allowSubtitles,
    subtitlesEnabled,
    subtitleStyle,
    selectedPresetStyleId,
    presetStyleOptions,
  ]);

  const isNoSubtitlesSelected = activeSubtitleOption.id === "none";

  const previewTextColor = rgbaToCss(
    activeSubtitleOption.rgba,
    "rgba(248, 246, 242, 1)"
  );
  const previewOutlineColor = rgbaToCss(
    activeSubtitleOption.outlineRgba,
    "rgba(10, 10, 12, 0.95)"
  );
  const previewBoxColor = activeSubtitleOption.showBox
    ? rgbaToCss(activeSubtitleOption.boxRgba, "rgba(15, 23, 42, 0.75)")
    : "transparent";

  return (
    <div className={styles.stepStack}>
      <div className={styles.stepHeader}>
        <h2 className={styles.stepTitle}>
          {isSpanish
            ? "3. Modo Visual de Escenas y Subtítulos"
            : "3. Scene Visual Mode & Video Subtitles"}
          <InfoPopover
            title={isSpanish ? "Movimiento y Subtítulos" : "Motion & Subtitles"}
            text={
              isSpanish
                ? "Elige cómo se animan las escenas y revisa la vista previa de subtítulos según tu preset."
                : "Choose how scenes animate and preview subtitle styles tailored to your preset."
            }
          />
        </h2>
        <p className={styles.stepSubtitle}>
          {isSpanish
            ? "Define cómo se animan las escenas y elige entre 3 estilos del preset o sin subtítulos."
            : "Define how scenes animate and choose from 3 preset styles or no subtitles."}
        </p>
      </div>

      <section
        key={
          errorField === "mediaMode" ? `media-err-${errorNonce}` : "media-ok"
        }
        ref={mediaSectionRef}
        className={`${styles.sectionBlock} ${
          errorField === "mediaMode" ? styles.fieldErrorShake : ""
        }`}
      >
        <div className={styles.sectionHeader}>
          <h3 className={styles.sectionHeading}>
            {isSpanish ? "Modo visual de escenas" : "Scene visual mode"}
            <InfoPopover
              title={isSpanish ? "Modo visual de escenas" : "Scene visual mode"}
              text={
                isSpanish
                  ? "Imagen + paneo aplica movimiento de cámara suave; escenas animadas o clips generan mayor dinamismo visual."
                  : "Image + camera motion adds smooth pans; motion scenes or short clips deliver higher visual dynamism."
              }
            />
          </h3>
          {activeModeItem && (
            <span className={styles.sectionSelection}>
              {activeModeItem.badge[lang]}
            </span>
          )}
        </div>

        <div className={styles.mediaGrid}>
          {activeMediaModes.map((item) => {
            const isLocked = isMediaModeLockedForPlan(
              item.id,
              planTier,
              item.availableForPlan
            );
            const isSelected = effectiveMediaMode === item.id && !isLocked;
            const catalogTag = item.trending
              ? isSpanish
                ? "Tendencia"
                : "Trending"
              : item.isNew
              ? isSpanish
                ? "Nuevo"
                : "New"
              : null;

            return (
              <button
                key={item.id}
                type="button"
                disabled={isLocked}
                onClick={() => {
                  if (!isLocked) {
                    onMediaModeChange?.(item.id);
                  }
                }}
                className={`${styles.optionCard} ${
                  isSelected ? styles.optionCardSelected : ""
                } ${isLocked ? styles.optionCardLocked : ""} ${
                  errorField === "mediaMode" ? styles.cardErrorBorder : ""
                }`}
              >
                <div className={styles.cardTitleRow}>
                  <span className={styles.cardTitle}>
                    {isLocked ? "🔒 " : ""}
                    {item.label[lang]}
                  </span>
                  <span className={styles.cardBadge}>
                    {catalogTag || item.badge[lang]}
                  </span>
                </div>
                <p className={styles.cardDesc}>{item.description[lang]}</p>
              </button>
            );
          })}
        </div>
      </section>

      <section
        key={
          errorField === "subtitleStyle" ? `subs-err-${errorNonce}` : "subs-ok"
        }
        ref={subtitlesSectionRef}
        className={`${styles.sectionBlock} ${
          errorField === "subtitleStyle" ? styles.fieldErrorShake : ""
        }`}
      >
        <div className={styles.sectionHeader}>
          <h3 className={styles.sectionHeading}>
            {isSpanish ? "Subtítulos en video" : "Video subtitles"}
            <InfoPopover
              title={isSpanish ? "Subtítulos en video" : "Video subtitles"}
              text={
                isSpanish
                  ? "Previsualiza 3 estilos adaptados a tu preset o elige Sin subtítulos."
                  : "Preview 3 styles tailored to your preset or choose No Subtitles."
              }
            />
          </h3>
          <span className={styles.sectionSelection}>
            {policy.allowSubtitles && subtitlesEnabled && !isNoSubtitlesSelected
              ? activeSubtitleOption.label[lang]
              : isSpanish
              ? "Sin subtítulos"
              : "No subtitles"}
          </span>
        </div>

        <div
          className={`${step4Styles.subtitlesCard} ${styles.subtitlesCompact} ${
            errorField === "subtitleStyle" ? styles.cardErrorBorder : ""
          }`}
        >
          {/* Vista previa de subtítulos */}
          <div className={styles.subtitlePreviewStage} aria-live="polite">
            <span className={styles.subtitlePreviewCaption}>
              {isSpanish ? "Vista previa" : "Live preview"} · {presetId}
              {visualFormatId ? ` · ${visualFormatId}` : ""}
            </span>
            {isNoSubtitlesSelected ? (
              <span className={styles.subtitlePreviewOff}>
                {isSpanish
                  ? "Sin subtítulos incrustados en el video"
                  : "No burned-in subtitles on the video"}
              </span>
            ) : (
              <span
                className={styles.subtitlePreviewLine}
                style={{
                  fontFamily: activeSubtitleOption.fontFamily || "Inter",
                  color: previewTextColor,
                  backgroundColor: previewBoxColor,
                  padding: activeSubtitleOption.showBox
                    ? "0.28rem 0.65rem"
                    : "0.15rem 0.35rem",
                  borderRadius: activeSubtitleOption.showBox ? "0.45rem" : "0",
                  textShadow: `0 0 2px ${previewOutlineColor}, 0 2px 6px ${previewOutlineColor}`,
                }}
              >
                {isSpanish
                  ? "Así se verá tu subtítulo en escena"
                  : "This is how your subtitle looks on screen"}
              </span>
            )}
          </div>

          {policy.allowSubtitles && (
            <div className={styles.subtitleStylesBlock}>
              <div className={styles.subtitleHeaderRow}>
                <span className={styles.subtitleBlockLabel}>
                  {isSpanish
                    ? `Opciones de subtítulo (${presetId})`
                    : `Subtitle options (${presetId})`}
                </span>
                {!canChooseSubtitleStyle && (
                  <span className={styles.subtitleLockNote}>
                    {isSpanish ? "🔒 Plan superior" : "🔒 Higher plan"}
                  </span>
                )}
              </div>

              <div className={styles.subtitleCardsGrid}>
                {subtitleChoices.map((styleItem) => {
                  const isNoneOption = styleItem.id === "none";
                  const catalogAvailable =
                    typeof styleItem.availableForPlan === "boolean"
                      ? styleItem.availableForPlan
                      : true;
                  const isStyleAllowed =
                    isNoneOption ||
                    (catalogAvailable &&
                      (canChooseSubtitleStyle || styleItem.id === "auto"));
                  const isSelected = isNoneOption
                    ? !subtitlesEnabled || subtitleStyle === "none"
                    : subtitlesEnabled &&
                      subtitleStyle !== "none" &&
                      activeSubtitleOption.id === styleItem.id;
                  const catalogTag = isNoneOption
                    ? isSpanish
                      ? "Off"
                      : "Off"
                    : styleItem.trending
                    ? isSpanish
                      ? "Tendencia"
                      : "Trending"
                    : styleItem.isNew
                    ? isSpanish
                      ? "Nuevo"
                      : "New"
                    : styleItem.fontFamily;

                  return (
                    <button
                      key={styleItem.id}
                      type="button"
                      disabled={!isStyleAllowed}
                      onClick={() => {
                        if (!isStyleAllowed) return;
                        if (isNoneOption) {
                          onSubtitlesEnabledChange(false);
                          onSubtitleStyleChange("none");
                        } else {
                          setSelectedPresetStyleId(styleItem.id);
                          onSubtitlesEnabledChange(true);
                          onSubtitleStyleChange(styleItem.id);
                        }
                      }}
                      className={`${styles.subtitleCard} ${
                        isSelected ? styles.subtitleCardSelected : ""
                      } ${!isStyleAllowed ? styles.optionCardLocked : ""} ${
                        errorField === "subtitleStyle"
                          ? styles.cardErrorBorder
                          : ""
                      }`}
                    >
                      <div className={styles.cardTitleRow}>
                        <span className={styles.cardTitle}>
                          {!isStyleAllowed ? "🔒 " : ""}
                          {styleItem.label[lang]}
                        </span>
                        <span className={styles.cardBadge}>{catalogTag}</span>
                      </div>
                      {styleItem.description?.[lang] && (
                        <p className={styles.cardDesc}>
                          {styleItem.description[lang]}
                        </p>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

export { WizardStep3 };
export default WizardStep3;