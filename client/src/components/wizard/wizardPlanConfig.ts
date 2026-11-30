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
  defaultVariantId: string;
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
    defaultVariantId: 'educational_explainer',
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
    basePreset: 'documentary',
    defaultVariantId: 'nature_documentary',
    badge: { en: 'Free Trial', es: 'Prueba Gratis' },
    label: { en: 'Travel & Nature', es: 'Viajes y Naturaleza' },
    description: {
      en: 'Scenic perspectives, fluid camera motion, and grounded storytelling.',
      es: 'Escenarios amplios, movimiento fluido y narrativa documental.',
    },
  },
  {
    id: 'corporate_and_business',
    basePreset: 'minimalist',
    defaultVariantId: 'corporate_presentation',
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
    defaultVariantId: 'cinematic_documentary',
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
    basePreset: 'cinematic',
    defaultVariantId: 'epic_story',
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
    basePreset: 'tiktok_viral',
    defaultVariantId: 'anime_cinematic',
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
    id: 'marketing_and_product',
    basePreset: 'luxury_brand',
    defaultVariantId: 'product_showcase',
    badge: { en: 'Plan+', es: 'Plan+' },
    label: {
      en: 'Marketing & Product',
      es: 'Marketing y Producto',
    },
    description: {
      en: 'Product highlights, commercial polish, and conversion-focused flow.',
      es: 'Enfoque en producto, estética comercial y llamado a la acción.',
    },
    isPaidOnly: true,
  },
  {
    id: 'social_and_viral',
    basePreset: 'tiktok_viral',
    defaultVariantId: 'tiktok_viral',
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
    basePreset: 'cinematic',
    defaultVariantId: 'motivational_speech',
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
    basePreset: 'tech_modern',
    defaultVariantId: 'futuristic_technology',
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

export const PRESET_VARIANT_ITEMS: PresetVariantDefinition[] = [
  // Educational & Explanatory
  {
    id: 'educational_explainer',
    categoryId: 'educational_and_explanatory',
    basePreset: 'educational',
    suggestedVisualStyle: 'minimalist_flat',
    motion: 'explainer_pull',
    badge: { en: 'Free Trial', es: 'Prueba Gratis' },
    label: { en: 'Educational Explainer', es: 'Explicador Educativo' },
    description: {
      en: 'Step-by-step clarity with smooth pull motion.',
      es: 'Explicación paso a paso con movimiento suave de acercamiento.',
    },
  },
  {
    id: 'science_explained',
    categoryId: 'educational_and_explanatory',
    basePreset: 'educational',
    suggestedVisualStyle: 'minimalist_flat',
    motion: 'science_reveal',
    badge: { en: 'Plan+', es: 'Plan+' },
    label: { en: 'Science Explained', es: 'Ciencia Explicada' },
    description: {
      en: 'Analytical reveal suited for concepts and experiments.',
      es: 'Revelación analítica ideal para conceptos y ciencia.',
    },
    isPaidOnly: true,
  },
  {
    id: 'history_explained',
    categoryId: 'educational_and_explanatory',
    basePreset: 'documentary',
    suggestedVisualStyle: 'realistic',
    motion: 'history_pan',
    badge: { en: 'Plan+', es: 'Plan+' },
    label: { en: 'History Explained', es: 'Historia Explicada' },
    description: {
      en: 'Historical context with measured documentary pans.',
      es: 'Contexto histórico con desplazamientos documentales pausados.',
    },
    isPaidOnly: true,
  },
  {
    id: 'animated_infographic',
    categoryId: 'educational_and_explanatory',
    basePreset: 'educational',
    suggestedVisualStyle: 'minimalist_flat',
    motion: 'infographic_step',
    badge: { en: 'Plan+', es: 'Plan+' },
    label: { en: 'Animated Infographic', es: 'Infografía Animada' },
    description: {
      en: 'Data-driven visual steps with crisp editorial framing.',
      es: 'Pasos visuales claros y ordenados tipo infografía.',
    },
    isPaidOnly: true,
  },
  {
    id: 'whiteboard_explanation',
    categoryId: 'educational_and_explanatory',
    basePreset: 'educational',
    suggestedVisualStyle: 'minimalist_flat',
    motion: 'whiteboard_pan',
    badge: { en: 'Plan+', es: 'Plan+' },
    label: { en: 'Whiteboard Explanation', es: 'Explicación en Pizarra' },
    description: {
      en: 'Clean diagram flow with steady educational narration.',
      es: 'Flujo visual limpio con locución didáctica constante.',
    },
    isPaidOnly: true,
  },

  // Travel & Nature
  {
    id: 'nature_documentary',
    categoryId: 'travel_and_nature',
    basePreset: 'documentary',
    suggestedVisualStyle: 'realistic',
    motion: 'nature_pan',
    badge: { en: 'Free Trial', es: 'Prueba Gratis' },
    label: { en: 'Nature Documentary', es: 'Documental de Naturaleza' },
    description: {
      en: 'Calm natural observation with wide landscape pans.',
      es: 'Observación natural serena con recorridos de paisaje.',
    },
  },
  {
    id: 'travel_cinematic',
    categoryId: 'travel_and_nature',
    basePreset: 'cinematic',
    suggestedVisualStyle: 'realistic',
    motion: 'aerial_glide',
    badge: { en: 'Plan+', es: 'Plan+' },
    label: { en: 'Travel Cinematic', es: 'Viaje Cinematográfico' },
    description: {
      en: 'Atmospheric travel scenes with smooth aerial glide.',
      es: 'Escenas de viaje atmosféricas con deslizamiento aéreo.',
    },
    isPaidOnly: true,
  },
  {
    id: 'adventure',
    categoryId: 'travel_and_nature',
    basePreset: 'cinematic',
    suggestedVisualStyle: 'realistic',
    motion: 'adventure_drift',
    badge: { en: 'Plan+', es: 'Plan+' },
    label: { en: 'Adventure', es: 'Aventura' },
    description: {
      en: 'Exploratory motion with evocative dramatic pacing.',
      es: 'Movimiento exploratorio con ritmo dramático envolvente.',
    },
    isPaidOnly: true,
  },
  {
    id: 'city_exploration',
    categoryId: 'travel_and_nature',
    basePreset: 'documentary',
    suggestedVisualStyle: 'realistic',
    motion: 'city_pan',
    badge: { en: 'Plan+', es: 'Plan+' },
    label: { en: 'City Exploration', es: 'Exploración Urbana' },
    description: {
      en: 'Urban streets and architecture with documentary balance.',
      es: 'Calles y arquitectura con balance documental.',
    },
    isPaidOnly: true,
  },
  {
    id: 'wildlife_documentary',
    categoryId: 'travel_and_nature',
    basePreset: 'documentary',
    suggestedVisualStyle: 'realistic',
    motion: 'wildlife_stalk',
    badge: { en: 'Plan+', es: 'Plan+' },
    label: { en: 'Wildlife Documentary', es: 'Documental de Fauna' },
    description: {
      en: 'Patient, observant motion focused on natural behavior.',
      es: 'Movimiento paciente y observador centrado en la fauna.',
    },
    isPaidOnly: true,
  },

  // Corporate & Business
  {
    id: 'corporate_presentation',
    categoryId: 'corporate_and_business',
    basePreset: 'minimalist',
    suggestedVisualStyle: 'minimalist_flat',
    motion: 'corporate_steady',
    badge: { en: 'Free Trial', es: 'Prueba Gratis' },
    label: { en: 'Corporate Presentation', es: 'Presentación Corporativa' },
    description: {
      en: 'Steady, composed delivery for business briefings.',
      es: 'Entrega firme y ordenada para presentaciones ejecutivas.',
    },
  },
  {
    id: 'business_overview',
    categoryId: 'corporate_and_business',
    basePreset: 'minimalist',
    suggestedVisualStyle: 'minimalist_flat',
    motion: 'corporate_steady',
    badge: { en: 'Plan+', es: 'Plan+' },
    label: { en: 'Business Overview', es: 'Panorama de Negocio' },
    description: {
      en: 'Concise summary of operations, value, and direction.',
      es: 'Síntesis clara de propuesta de valor y operación.',
    },
    isPaidOnly: true,
  },
  {
    id: 'startup_pitch',
    categoryId: 'corporate_and_business',
    basePreset: 'tech_modern',
    suggestedVisualStyle: 'minimalist_flat',
    motion: 'pitch_push',
    badge: { en: 'Plan+', es: 'Plan+' },
    label: { en: 'Startup Pitch', es: 'Pitch de Startup' },
    description: {
      en: 'Forward-looking momentum tailored for product pitches.',
      es: 'Impulso directo ideal para presentar productos o proyectos.',
    },
    isPaidOnly: true,
  },
  {
    id: 'professional_training',
    categoryId: 'corporate_and_business',
    basePreset: 'educational',
    suggestedVisualStyle: 'minimalist_flat',
    motion: 'explainer_pull',
    badge: { en: 'Plan+', es: 'Plan+' },
    label: { en: 'Professional Training', es: 'Capacitación Profesional' },
    description: {
      en: 'Clear instructional flow for onboarding and guides.',
      es: 'Flujo formativo claro para guías y capacitación.',
    },
    isPaidOnly: true,
  },
  {
    id: 'company_profile',
    categoryId: 'corporate_and_business',
    basePreset: 'luxury_brand',
    suggestedVisualStyle: 'realistic',
    motion: 'brand_glide',
    badge: { en: 'Plan+', es: 'Plan+' },
    label: { en: 'Company Profile', es: 'Perfil de Empresa' },
    description: {
      en: 'Refined brand presence with smooth visual transitions.',
      es: 'Presencia de marca refinada con transiciones suaves.',
    },
    isPaidOnly: true,
  },

  // Cinematographic
  {
    id: 'cinematic_documentary',
    categoryId: 'cinematographic',
    basePreset: 'documentary',
    suggestedVisualStyle: 'realistic',
    motion: 'documentary_glide',
    badge: { en: 'Plan+', es: 'Plan+' },
    label: { en: 'Cinematic Documentary', es: 'Documental Cinematográfico' },
    description: {
      en: 'Atmospheric documentary framing with smooth glide.',
      es: 'Encuadre documental atmosférico con deslizamiento suave.',
    },
    isPaidOnly: true,
  },
  {
    id: 'epic_cinematic',
    categoryId: 'cinematographic',
    basePreset: 'cinematic',
    suggestedVisualStyle: 'realistic',
    motion: 'epic_sweep',
    badge: { en: 'Plan+', es: 'Plan+' },
    label: { en: 'Epic Cinematic', es: 'Épico Cinematográfico' },
    description: {
      en: 'Sweeping camera movement and heightened dramatic scale.',
      es: 'Barridos amplios y escala dramática de gran impacto.',
    },
    isPaidOnly: true,
  },
  {
    id: 'film_noir',
    categoryId: 'cinematographic',
    basePreset: 'dark_mystery',
    suggestedVisualStyle: 'realistic',
    motion: 'noir_drift',
    badge: { en: 'Plan+', es: 'Plan+' },
    label: { en: 'Film Noir', es: 'Cine Negro / Misterio' },
    description: {
      en: 'Low-key suspense with slow, moody camera drift.',
      es: 'Suspenso sobrio con movimiento lento y atmósfera oscura.',
    },
    isPaidOnly: true,
  },
  {
    id: 'golden_hour',
    categoryId: 'cinematographic',
    basePreset: 'cinematic',
    suggestedVisualStyle: 'realistic',
    motion: 'golden_dolly',
    badge: { en: 'Plan+', es: 'Plan+' },
    label: { en: 'Golden Hour', es: 'Hora Dorada' },
    description: {
      en: 'Warm cinematic light and gentle dolly movement.',
      es: 'Luz cálida cinematográfica y movimiento suave.',
    },
    isPaidOnly: true,
  },
  {
    id: 'dramatic_storytelling',
    categoryId: 'cinematographic',
    basePreset: 'cinematic',
    suggestedVisualStyle: 'realistic',
    motion: 'dramatic_push',
    badge: { en: 'Plan+', es: 'Plan+' },
    label: { en: 'Dramatic Storytelling', es: 'Narrativa Dramática' },
    description: {
      en: 'Measured emotional tension with deliberate pushes.',
      es: 'Tensión emocional cuidada con acercamientos marcados.',
    },
    isPaidOnly: true,
  },

  // Storytelling & Narrative
  {
    id: 'epic_story',
    categoryId: 'storytelling_and_narrative',
    basePreset: 'cinematic',
    suggestedVisualStyle: 'realistic',
    motion: 'epic_sweep',
    badge: { en: 'Plan+', es: 'Plan+' },
    label: { en: 'Epic Story', es: 'Historia Épica' },
    description: {
      en: 'Grand narrative arc with sweeping scene transitions.',
      es: 'Arco narrativo amplio con transiciones envolventes.',
    },
    isPaidOnly: true,
  },
  {
    id: 'fantasy_adventure',
    categoryId: 'storytelling_and_narrative',
    basePreset: 'cinematic',
    suggestedVisualStyle: 'cartoon_2d',
    motion: 'adventure_drift',
    badge: { en: 'Plan+', es: 'Plan+' },
    label: { en: 'Fantasy Adventure', es: 'Aventura de Fantasía' },
    description: {
      en: 'Imaginative quest flow with expressive visual motion.',
      es: 'Aventura imaginativa con movimiento expresivo.',
    },
    isPaidOnly: true,
  },
  {
    id: 'emotional_story',
    categoryId: 'storytelling_and_narrative',
    basePreset: 'cinematic',
    suggestedVisualStyle: 'realistic',
    motion: 'emotional_push',
    badge: { en: 'Plan+', es: 'Plan+' },
    label: { en: 'Emotional Story', es: 'Historia Emotiva' },
    description: {
      en: 'Intimate pacing focused on human resonance.',
      es: 'Ritmo íntimo enfocado en la carga emocional.',
    },
    isPaidOnly: true,
  },
  {
    id: 'mystery',
    categoryId: 'storytelling_and_narrative',
    basePreset: 'dark_mystery',
    suggestedVisualStyle: 'realistic',
    motion: 'noir_drift',
    badge: { en: 'Plan+', es: 'Plan+' },
    label: { en: 'Mystery', es: 'Misterio' },
    description: {
      en: 'Intriguing suspense with deliberate pauses.',
      es: 'Suspenso constante con pausas narrativas marcadas.',
    },
    isPaidOnly: true,
  },
  {
    id: 'historical_story',
    categoryId: 'storytelling_and_narrative',
    basePreset: 'documentary',
    suggestedVisualStyle: 'realistic',
    motion: 'history_pan',
    badge: { en: 'Plan+', es: 'Plan+' },
    label: { en: 'Historical Story', es: 'Relato Histórico' },
    description: {
      en: 'Narrative retelling of past events and figures.',
      es: 'Relato de hechos y personajes históricos.',
    },
    isPaidOnly: true,
  },

  // Animation & Entertainment
  {
    id: 'anime_cinematic',
    categoryId: 'animation_and_entertainment',
    basePreset: 'cinematic',
    suggestedVisualStyle: 'anime',
    motion: 'anime_glide',
    badge: { en: 'Plan+', es: 'Plan+' },
    label: { en: 'Anime Cinematic', es: 'Anime Cinematográfico' },
    description: {
      en: 'Stylized animation with expressive lighting and glide.',
      es: 'Animación estilizada con luz expresiva y movimiento fluido.',
    },
    isPaidOnly: true,
  },
  {
    id: '3d_animated_story',
    categoryId: 'animation_and_entertainment',
    basePreset: 'educational',
    suggestedVisualStyle: '3d_animation',
    motion: '3d_orbit',
    badge: { en: 'Plan+', es: 'Plan+' },
    label: { en: '3D Animated Story', es: 'Historia Animada 3D' },
    description: {
      en: 'Stylized 3D studio depth with orbital camera motion.',
      es: 'Profundidad 3D de estudio con cámara orbital.',
    },
    isPaidOnly: true,
  },
  {
    id: 'cartoon_comedy',
    categoryId: 'animation_and_entertainment',
    basePreset: 'mr_beast',
    suggestedVisualStyle: 'cartoon_2d',
    motion: 'comedy_pop',
    badge: { en: 'Plan+', es: 'Plan+' },
    label: { en: 'Cartoon Comedy', es: 'Comedia Animada' },
    description: {
      en: 'Lively comedic timing with snappy visual pops.',
      es: 'Ritmo cómico vivo con transiciones ágiles.',
    },
    isPaidOnly: true,
  },
  {
    id: 'manga_action',
    categoryId: 'animation_and_entertainment',
    basePreset: 'mr_beast',
    suggestedVisualStyle: 'comic',
    motion: 'action_punch',
    badge: { en: 'Plan+', es: 'Plan+' },
    label: { en: 'Manga Action', es: 'Acción Estilo Manga' },
    description: {
      en: 'High-energy cuts and bold graphic impact.',
      es: 'Cortes de alta energía e impacto gráfico marcado.',
    },
    isPaidOnly: true,
  },
  {
    id: 'claymation_story',
    categoryId: 'animation_and_entertainment',
    basePreset: 'minimalist',
    suggestedVisualStyle: 'cartoon_2d',
    motion: 'clay_wobble',
    badge: { en: 'Plan+', es: 'Plan+' },
    label: { en: 'Claymation Story', es: 'Historia tipo Claymation' },
    description: {
      en: 'Tactile, playful rhythm with gentle stop-motion feel.',
      es: 'Ritmo lúdico y táctil con aire artesanal.',
    },
    isPaidOnly: true,
  },

  // Marketing & Product
  {
    id: 'product_showcase',
    categoryId: 'marketing_and_product',
    basePreset: 'luxury_brand',
    suggestedVisualStyle: 'realistic',
    motion: 'showcase_arc',
    badge: { en: 'Plan+', es: 'Plan+' },
    label: { en: 'Product Showcase', es: 'Vitrina de Producto' },
    description: {
      en: 'Highlights product features with smooth arc motion.',
      es: 'Destaca atributos del producto con movimiento en arco.',
    },
    isPaidOnly: true,
  },
  {
    id: 'luxury_commercial',
    categoryId: 'marketing_and_product',
    basePreset: 'luxury_brand',
    suggestedVisualStyle: 'cinematic_film',
    motion: 'luxury_silk',
    badge: { en: 'Plan+', es: 'Plan+' },
    label: { en: 'Luxury Commercial', es: 'Comercial de Lujo' },
    description: {
      en: 'High-polish premium aesthetic with unhurried flow.',
      es: 'Estética premium cuidada con ritmo pausado y elegante.',
    },
    isPaidOnly: true,
  },
  {
    id: 'brand_promotion',
    categoryId: 'marketing_and_product',
    basePreset: 'luxury_brand',
    suggestedVisualStyle: 'realistic',
    motion: 'brand_glide',
    badge: { en: 'Plan+', es: 'Plan+' },
    label: { en: 'Brand Promotion', es: 'Promoción de Marca' },
    description: {
      en: 'Cohesive brand positioning with clean transitions.',
      es: 'Posicionamiento de marca con transiciones limpias.',
    },
    isPaidOnly: true,
  },
  {
    id: 'product_explainer',
    categoryId: 'marketing_and_product',
    basePreset: 'tech_modern',
    suggestedVisualStyle: 'minimalist_flat',
    motion: 'explainer_pull',
    badge: { en: 'Plan+', es: 'Plan+' },
    label: { en: 'Product Explainer', es: 'Explicador de Producto' },
    description: {
      en: 'Shows how a solution works clearly and concisely.',
      es: 'Explica cómo funciona el producto de forma directa.',
    },
    isPaidOnly: true,
  },
  {
    id: 'lifestyle_advertisement',
    categoryId: 'marketing_and_product',
    basePreset: 'luxury_brand',
    suggestedVisualStyle: 'realistic',
    motion: 'lifestyle_drift',
    badge: { en: 'Plan+', es: 'Plan+' },
    label: { en: 'Lifestyle Advertisement', es: 'Anuncio de Estilo de Vida' },
    description: {
      en: 'Everyday aspirational scenes with natural warmth.',
      es: 'Escenas cotidianas aspiracionales con calidez natural.',
    },
    isPaidOnly: true,
  },

  // Social & Viral
  {
    id: 'tiktok_viral',
    categoryId: 'social_and_viral',
    basePreset: 'tiktok_viral',
    suggestedVisualStyle: 'cartoon_2d',
    motion: 'viral_snap',
    badge: { en: 'Plan+', es: 'Plan+' },
    label: { en: 'TikTok Viral', es: 'TikTok Viral' },
    description: {
      en: 'Snappy short-form pacing designed to hold attention.',
      es: 'Ritmo ágil para formato corto pensado para retener.',
    },
    isPaidOnly: true,
  },
  {
    id: 'instagram_reels',
    categoryId: 'social_and_viral',
    basePreset: 'tiktok_viral',
    suggestedVisualStyle: 'realistic',
    motion: 'viral_snap',
    badge: { en: 'Plan+', es: 'Plan+' },
    label: { en: 'Instagram Reels', es: 'Instagram Reels' },
    description: {
      en: 'Conversational energy with dynamic visual shifts.',
      es: 'Tono conversacional con cambios visuales dinámicos.',
    },
    isPaidOnly: true,
  },
  {
    id: 'youtube_shorts',
    categoryId: 'social_and_viral',
    basePreset: 'mr_beast',
    suggestedVisualStyle: 'realistic',
    motion: 'shorts_punch',
    badge: { en: 'Plan+', es: 'Plan+' },
    label: { en: 'YouTube Shorts', es: 'YouTube Shorts' },
    description: {
      en: 'High-momentum cadence with punchy emphasis.',
      es: 'Cadencia de alto ritmo con énfasis directo.',
    },
    isPaidOnly: true,
  },
  {
    id: 'fast_facts',
    categoryId: 'social_and_viral',
    basePreset: 'tiktok_viral',
    suggestedVisualStyle: 'minimalist_flat',
    motion: 'fast_pan',
    badge: { en: 'Plan+', es: 'Plan+' },
    label: { en: 'Fast Facts', es: 'Datos Rápidos' },
    description: {
      en: 'Quick, scannable facts with brisk transitions.',
      es: 'Datos puntuales y rápidos con transiciones ágiles.',
    },
    isPaidOnly: true,
  },
  {
    id: 'trending_edit',
    categoryId: 'social_and_viral',
    basePreset: 'tiktok_viral',
    suggestedVisualStyle: 'realistic',
    motion: 'viral_snap',
    badge: { en: 'Plan+', es: 'Plan+' },
    label: { en: 'Trending Edit', es: 'Edición de Tendencia' },
    description: {
      en: 'Modern social rhythm with crisp visual beats.',
      es: 'Ritmo social actual con transiciones marcadas.',
    },
    isPaidOnly: true,
  },

  // Motivational & Inspirational
  {
    id: 'motivational_speech',
    categoryId: 'motivational_and_inspirational',
    basePreset: 'cinematic',
    suggestedVisualStyle: 'realistic',
    motion: 'ascend_push',
    badge: { en: 'Plan+', es: 'Plan+' },
    label: { en: 'Motivational Speech', es: 'Discurso Motivacional' },
    description: {
      en: 'Rising emotional cadence with upward camera push.',
      es: 'Cadencia ascendente con acercamiento progresivo.',
    },
    isPaidOnly: true,
  },
  {
    id: 'success_mindset',
    categoryId: 'motivational_and_inspirational',
    basePreset: 'luxury_brand',
    suggestedVisualStyle: 'realistic',
    motion: 'ascend_push',
    badge: { en: 'Plan+', es: 'Plan+' },
    label: { en: 'Success Mindset', es: 'Mentalidad de Crecimiento' },
    description: {
      en: 'Focused, composed narration with steady conviction.',
      es: 'Narración serena y firme enfocada en constancia.',
    },
    isPaidOnly: true,
  },
  {
    id: 'life_lessons',
    categoryId: 'motivational_and_inspirational',
    basePreset: 'documentary',
    suggestedVisualStyle: 'realistic',
    motion: 'documentary_glide',
    badge: { en: 'Plan+', es: 'Plan+' },
    label: { en: 'Life Lessons', es: 'Lecciones de Vida' },
    description: {
      en: 'Reflective delivery with smooth, grounded motion.',
      es: 'Tono reflexivo con movimiento sereno y cercano.',
    },
    isPaidOnly: true,
  },
  {
    id: 'inspirational_journey',
    categoryId: 'motivational_and_inspirational',
    basePreset: 'cinematic',
    suggestedVisualStyle: 'realistic',
    motion: 'epic_sweep',
    badge: { en: 'Plan+', es: 'Plan+' },
    label: { en: 'Inspirational Journey', es: 'Camino Inspirador' },
    description: {
      en: 'Progression from challenge to clarity with wide sweeps.',
      es: 'Avance del reto a la claridad con planos amplios.',
    },
    isPaidOnly: true,
  },

  // Technology & Futuristic
  {
    id: 'futuristic_technology',
    categoryId: 'technology_and_futuristic',
    basePreset: 'tech_modern',
    suggestedVisualStyle: 'minimalist_flat',
    motion: 'tech_scan',
    badge: { en: 'Plan+', es: 'Plan+' },
    label: { en: 'Futuristic Technology', es: 'Tecnología Futurista' },
    description: {
      en: 'Crisp technical pacing with sleek scanning motion.',
      es: 'Ritmo técnico claro con movimiento limpio y preciso.',
    },
    isPaidOnly: true,
  },
  {
    id: 'cyberpunk',
    categoryId: 'technology_and_futuristic',
    basePreset: 'tech_modern',
    suggestedVisualStyle: 'cartoon_2d',
    motion: 'cyber_pan',
    badge: { en: 'Plan+', es: 'Plan+' },
    label: { en: 'Cyberpunk', es: 'Cyberpunk' },
    description: {
      en: 'High-contrast futuristic mood with lateral camera pans.',
      es: 'Atmósfera futurista contrastada con paneos laterales.',
    },
    isPaidOnly: true,
  },
  {
    id: 'ai_and_innovation',
    categoryId: 'technology_and_futuristic',
    basePreset: 'tech_modern',
    suggestedVisualStyle: 'minimalist_flat',
    motion: 'tech_scan',
    badge: { en: 'Plan+', es: 'Plan+' },
    label: { en: 'AI & Innovation', es: 'IA e Innovación' },
    description: {
      en: 'Clear articulation of AI workflows and modern systems.',
      es: 'Explicación ágil de sistemas, automatización e IA.',
    },
    isPaidOnly: true,
  },
  {
    id: 'sci_fi_documentary',
    categoryId: 'technology_and_futuristic',
    basePreset: 'documentary',
    suggestedVisualStyle: 'realistic',
    motion: 'scifi_drift',
    badge: { en: 'Plan+', es: 'Plan+' },
    label: { en: 'Sci-Fi Documentary', es: 'Documental de Ciencia Ficción' },
    description: {
      en: 'Speculative concepts treated with documentary poise.',
      es: 'Conceptos futuristas tratados con tono documental.',
    },
    isPaidOnly: true,
  },
  {
    id: 'digital_world',
    categoryId: 'technology_and_futuristic',
    basePreset: 'tech_modern',
    suggestedVisualStyle: '3d_render',
    motion: '3d_orbit',
    badge: { en: 'Plan+', es: 'Plan+' },
    label: { en: 'Digital World', es: 'Mundo Digital' },
    description: {
      en: 'Dimensional digital visuals with smooth orbital motion.',
      es: 'Visuales digitales con profundidad y cámara orbital.',
    },
    isPaidOnly: true,
  },
];

const ALL_VARIANT_IDS = PRESET_VARIANT_ITEMS.map((v) => v.id);

export const GLOBAL_ADMIN_PLAN_CONFIG: GlobalAdminPlanConfig = {
  version: 2,
  updatedAt: '2026-11-29T00:00:00.000Z',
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
      variants: {
        mode: 'allowlist',
        allowed: [
          'educational_explainer',
          'nature_documentary',
          'corporate_presentation',
        ],
        locked: ALL_VARIANT_IDS.filter(
          (id) =>
            ![
              'educational_explainer',
              'nature_documentary',
              'corporate_presentation',
            ].includes(id)
        ),
      },
      presets: {
        mode: 'allowlist',
        allowed: ['default', 'educational', 'minimalist', 'documentary'],
        locked: [
          'cinematic',
          'tiktok_viral',
          'mr_beast',
          'netflix',
          'luxury_brand',
          'tech_modern',
          'dark_mystery',
        ],
      },
      defaultPresetId: 'educational',
      styleFormats: {
        mode: 'allowlist',
        allowed: ['realistic', 'cartoon_2d', 'minimalist_flat'],
        locked: [
          'cempasuchil-editorial',
          '3d_render',
          '3d_animation',
          'cinematic_film',
          'anime',
          'comic',
          'retro_vintage',
          'surreal_editorial',
        ],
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
      variants: { mode: 'all', locked: [] },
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
      variants: { mode: 'all', locked: [] },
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
      variants: { mode: 'all', locked: [] },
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
