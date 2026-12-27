// config/globals.js

const production = process.env.NODE_ENV === 'production';
const AUTH_SESSION = Object.freeze({
  cookieName: production ? '__Host-cempai_session' : 'cempai_session',
  maxAgeSeconds: Number(process.env.AUTH_SESSION_TTL_SECONDS ?? 28800),
  secure: production,
  sameSite: process.env.AUTH_SESSION_SAME_SITE || 'lax',
  allowedOrigins: (process.env.AUTH_ALLOWED_ORIGINS ||
    (production ? '' : 'http://localhost:5173,http://127.0.0.1:5173'))
    .split(',').map((origin) => origin.trim()).filter(Boolean)
});

const STUDIO_LITE_PLAN_CONFIG = require('./studioLitePlans.json');

const ALL_PRODUCTS = ['studio_lite', 'director_studio', 'blueprints', 'memories'];

const PRODUCTS = {
  studio_lite: {
    key: 'studio_lite',
    label: 'Studio Lite',
    allowsCustomOverrides: false
  },
  director_studio: {
    key: 'director_studio',
    label: 'Director Studio',
    allowsCustomOverrides: true
  },
  blueprints: {
    key: 'blueprints',
    label: 'Studio Blueprints',
    allowsCustomOverrides: true
  },
  memories: {
    key: 'memories',
    label: 'Memories & Stories',
    allowsCustomOverrides: true
  }
};

const CREDIT_CONFIG = {
  freeTrialInitialCredits: STUDIO_LITE_PLAN_CONFIG.free_trial.credits.initialCredits,
  videoCreditCost: STUDIO_LITE_PLAN_CONFIG.free_trial.credits.videoCreditCost,
  minCreditsToGenerate: STUDIO_LITE_PLAN_CONFIG.free_trial.credits.minCreditsToGenerate,
  byPlan: Object.fromEntries(Object.entries(STUDIO_LITE_PLAN_CONFIG).map(
    ([plan, { credits }]) => [plan, credits]
  ))
};

function publicPlanPolicy({ credits: _credits, ...policy }) {
  return {
    ...policy,
    allowedDurations: policy.allowedDurationsSec,
    maxDurationSeconds: Math.max(...policy.allowedDurationsSec)
  };
}

const PLAN_POLICIES = {
  free_trial: {
    ...publicPlanPolicy(STUDIO_LITE_PLAN_CONFIG.free_trial),
    key: 'free_trial',
    allowedPresetVariants: 'null',
    maxMotionImagesPerVideo: 0,
    allowCustomOutroCta: false,
    maxCustomOutroLength: 0
  },
  pay_per_video: {
    ...publicPlanPolicy(STUDIO_LITE_PLAN_CONFIG.pay_per_video),
    key: 'pay_per_video',
    allowedPresetVariants: 'null',
    maxMotionImagesPerVideo: 2,
    allowCustomOutroCta: true,
    maxCustomOutroLength: 150
  },
  pro: {
    ...publicPlanPolicy(STUDIO_LITE_PLAN_CONFIG.pro),
    key: 'pro',
    allowedPresetVariants: 'null',
    maxMotionImagesPerVideo: 4,
    allowCustomOutroCta: true,
    maxCustomOutroLength: 220
  },
  unlimited: {
    ...publicPlanPolicy(STUDIO_LITE_PLAN_CONFIG.unlimited),
    key: 'unlimited',
    allowedPresetVariants: 'null',
    maxMotionImagesPerVideo: null,
    allowCustomOutroCta: true,
    maxCustomOutroLength: 220
  }
};

// Centralized global configuration for all AI models across the pipeline.
const AI_MODELS = {
  llm: {
    provider: 'google-gemini',
    defaultModelId: process.env.GEMINI_SCRIPT_MODEL || 'gemini-3.8-flash',
    fallbackModelId:
      process.env.GEMINI_SCRIPT_FALLBACK_MODEL || 'gemini-3.8-flash',
    byPreset: {}
  },
  tts: {
    provider: 'elevenlabs',
    defaultModelId: process.env.ELEVENLABS_TTS_MODEL || 'eleven_v4',
    fallbackModelId: process.env.ELEVENLABS_TTS_FALLBACK_MODEL || 'eleven_v4',
    tagSupportedModels: [
      'eleven_v4',
      'eleven_v4_turbo',
      'eleven-v4',
      'eleven-v4-turbo'
    ],
    byPreset: {
      default: 'eleven_v4',
      cinematic: 'eleven_v4',
      educational: 'eleven_v4',
      storytelling: 'eleven_v4',
      animated_entertainment: 'eleven_v4',
      viral_social: 'eleven_v4',
      motivational: 'eleven_v4',
      tech_futuristic: 'eleven_v4',
      travel_nature: 'eleven_v4',
      corporate_pro: 'eleven_v4',
      minimalist: 'eleven_v4',
      horror_mystery: 'eleven_v4',
      humor_comedy: 'eleven_v4',
      biographies: 'eleven_v4',
      finance_business: 'eleven_v4',
      reviews_comparisons: 'eleven_v4'
    },
    byPlan: {}
  },
  stt: {
    provider: 'elevenlabs',
    defaultModelId: process.env.ELEVENLABS_STT_MODEL || 'scribe_v3',
    fallbackModelId: process.env.ELEVENLABS_STT_FALLBACK_MODEL || 'scribe_v3'
  },
  image: {
    provider: 'google-gemini',
    defaultModelId: process.env.GEMINI_IMAGE_MODEL || 'gemini-2.5-flash-image',
    fallbackModelId:
      process.env.GEMINI_IMAGE_FALLBACK_MODEL || 'gemini-2.5-flash-image',
    byPreset: {}
  },
  motion: {
    provider: 'google-gemini',
    defaultModelId:
      process.env.GEMINI_MOTION_IMAGE_MODEL || 'gemini-omni-1.2-flash',
    fallbackModelId:
      process.env.GEMINI_MOTION_IMAGE_MODEL || 'gemini-omni-1.2-flash',
    byPreset: {},
    byPlan: {}
  },
  videoClip: {
    provider: 'google-gemini',
    defaultModelId:
      process.env.GEMINI_VIDEO_CLIP_MODEL ||
      process.env.GEMINI_MOTION_IMAGE_MODEL ||
      'gemini-omni-1.2-flash',
    fallbackModelId:
      process.env.GEMINI_VIDEO_CLIP_FALLBACK_MODEL ||
      process.env.GEMINI_MOTION_IMAGE_FALLBACK_MODEL ||
      'gemini-omni-1.2-flash',
    includeNativeAudio: false,
    byPreset: {},
    byPlan: {}
  }
};

// Backward compatibility for existing code reading VOICE_MODEL_CONFIG directly
const VOICE_MODEL_CONFIG = AI_MODELS.tts;

// 8 flexible voices in Spanish (es) + 8 flexible voices in English (en) for Studio Lite.
const VOICE_CATALOG = {
  // --- SPANISH (es) - 8 flexible voices ---
  es_voice_1: {
    id: 'QmPfzE500cXXHM9uQKGc',
    name: 'es_voice_1',
    voiceName: 'Issac',
    language: 'es',
    profile: 'flexible_dynamic',
    tier: 'free',
    accent: 'es',
    products: ALL_PRODUCTS
  },
  es_voice_2: {
    id: 'p5EUznrYaWnafKvUkNiR',
    name: 'es_voice_2',
    voiceName: 'Gaby',
    language: 'es',
    profile: 'flexible_conversational',
    tier: 'free',
    accent: 'es',
    products: ALL_PRODUCTS
  },
  es_voice_3: {
    id: 'htFfPSZGJwjBv1CL0aMD',
    name: 'es_voice_3',
    voiceName: 'Atonio',
    language: 'es',
    profile: 'flexible_clear',
    tier: 'free',
    accent: 'es',
    products: ALL_PRODUCTS
  },
  es_voice_4: {
    id: 'p1Q3ihQuPjyyENa1RGtl',
    name: 'es_voice_4',
    voiceName: 'Tom',
    language: 'es',
    profile: 'flexible_narrative',
    tier: 'pro',
    accent: 'es',
    products: ALL_PRODUCTS
  },
  es_voice_5: {
    id: 'dQ0C8BEdKF2odmELvNee',
    name: 'es_voice_5',
    voiceName: 'David',
    language: 'es',
    profile: 'flexible_polished',
    tier: 'pro',
    accent: 'es',
    products: ALL_PRODUCTS
  },
  es_voice_6: {
    id: 'kcQkGnn0HAT2JRDQ4Ljp',
    name: 'es_voice_6',
    voiceName: 'Norah',
    language: 'es',
    profile: 'flexible_warm',
    tier: 'pro',
    accent: 'es',
    products: ALL_PRODUCTS
  },
  es_voice_7: {
    id: 'EYBbN7OENxAX5QX56IiW',
    name: 'es_voice_7',
    voiceName: 'Kate',
    language: 'es',
    profile: 'flexible_narrative',
    tier: 'pro',
    accent: 'es',
    products: ALL_PRODUCTS
  },
  es_voice_8: {
    id: 'HNSF1CTQmub252yhXROX',
    name: 'es_voice_8',
    voiceName: 'Marco',
    language: 'es',
    profile: 'flexible_clear',
    tier: 'pro',
    accent: 'es',
    products: ALL_PRODUCTS
  },

  // --- ENGLISH (en) - 8 flexible voices ---
  en_voice_1: {
    id: 'FSZ4QLofSALZxepAyq63',
    name: 'en_voice_1',
    voiceName: 'Liam',
    language: 'en',
    profile: 'flexible_dynamic',
    tier: 'free',
    accent: 'en',
    products: ALL_PRODUCTS
  },
  en_voice_2: {
    id: 'MClEFoImJXBTgLwdLI5n',
    name: 'en_voice_2',
    voiceName: 'Ivy',
    language: 'en',
    profile: 'flexible_conversational',
    tier: 'free',
    accent: 'en',
    products: ALL_PRODUCTS
  },
  en_voice_3: {
    id: 'gSaBu1pZi4Eb56QGbOoS',
    name: 'en_voice_3',
    voiceName: 'David',
    language: 'en',
    profile: 'flexible_clear',
    tier: 'free',
    accent: 'en',
    products: ALL_PRODUCTS
  },
  en_voice_4: {
    id: 'iq1GS1mcjc63xtqTrsFh',
    name: 'en_voice_4',
    voiceName: 'Piksel',
    language: 'en',
    profile: 'flexible_narrative',
    tier: 'pro',
    accent: 'en',
    products: ALL_PRODUCTS
  },
  en_voice_5: {
    id: 'lJ00RZOOoE490i3hnZDL',
    name: 'en_voice_5',
    voiceName: 'Stu G',
    language: 'en',
    profile: 'flexible_polished',
    tier: 'pro',
    accent: 'en',
    products: ALL_PRODUCTS
  },
  en_voice_6: {
    id: 'SQQyvkXssth4s6HD2OuR',
    name: 'en_voice_6',
    voiceName: 'Belle B',
    language: 'en',
    profile: 'flexible_warm',
    tier: 'pro',
    accent: 'en',
    products: ALL_PRODUCTS
  },
  en_voice_7: {
    id: 'DODLEQrClDo8wCz460ld',
    name: 'en_voice_7',
    voiceName: 'Lauren',
    language: 'en',
    profile: 'flexible_narrative',
    tier: 'pro',
    accent: 'en',
    products: ALL_PRODUCTS
  },
  en_voice_8: {
    id: 'NOpBlnGInO9m6vDvFkFC',
    name: 'en_voice_8',
    voiceName: 'Spuds Oxley',
    language: 'en',
    profile: 'flexible_clear',
    tier: 'pro',
    accent: 'en',
    products: ALL_PRODUCTS
  }
};

const STUDIO_LITE_VOICES_BY_LANG = {
  es: [
    'es_voice_1',
    'es_voice_2',
    'es_voice_3',
    'es_voice_4',
    'es_voice_5',
    'es_voice_6',
    'es_voice_7',
    'es_voice_8'
  ],
  en: [
    'en_voice_1',
    'en_voice_2',
    'en_voice_3',
    'en_voice_4',
    'en_voice_5',
    'en_voice_6',
    'en_voice_7',
    'en_voice_8'
  ]
};

function getStudioLiteVoices(language = 'en', userPlan = 'free_trial') {
  const langKey = String(language || 'en')
    .toLowerCase()
    .startsWith('es')
    ? 'es'
    : 'en';
  const policyKey = Object.prototype.hasOwnProperty.call(PLAN_POLICIES, userPlan)
    ? userPlan
    : 'free_trial';
  const allowProVoices = Boolean(PLAN_POLICIES[policyKey]?.allowProVoices);

  return (STUDIO_LITE_VOICES_BY_LANG[langKey] || []).map((key) => {
    const voice = VOICE_CATALOG[key];
    return {
      key,
      ...voice,
      availableForPlan: voice.tier === 'free' || allowProVoices
    };
  });
}

const VOICE_MAP = Object.fromEntries(
  Object.entries(VOICE_CATALOG)
    .filter(([, meta]) => Boolean(meta.id))
    .map(([key, meta]) => [key, meta.id])
);

const TONE_ALIASES = {
  professional: 'direct',
  casual: 'storytelling'
};

const MUSIC_DEFAULTS = {
  defaultCategory: 'default',
  baseVolume: 0.18,
  duckingEnabled: true,
  fadeOutSeconds: 2
};

const PRESET_DEFAULTS = {
  defaultPresetKey: 'default',
  cameraMotion: 'gentle_push',
  colorMood: 'balanced_natural',
  eqFilter: null,
  music: { ...MUSIC_DEFAULTS }
};

// Single source of truth for base presets (1c — userInputs.preset)
const PRESETS = {
  default: {
    key: 'default',
    order: 0,
    label: 'Default',
    scriptDirective: {
      tone: 'balanced, clear, engaging',
      pacing: 'medium',
      hookStyle: 'direct curiosity question or clear premise',
      ctaStyle: 'clean, natural call to action'
    },
    visualDirective: {
      preferredMediaMode: 'static_only',
      motionIntensity: 'moderate',
      compositionHint: 'clear focal subject, balanced framing, natural lighting'
    },
    renderDirective: {
      cameraMotion: PRESET_DEFAULTS.cameraMotion,
      colorMood: PRESET_DEFAULTS.colorMood,
      eqFilter: PRESET_DEFAULTS.eqFilter
    },
    musicDirective: {
      category: 'default',
      baseVolume: 0.18,
      duckingEnabled: true,
      fadeOutSeconds: 2
    },
    subtitlePresetKey: 'default',
    voiceSettings: {
      speed: 0.98,
      stability: 0.48,
      style: 0.2,
      similarity_boost: 0.78,
      use_speaker_boost: true
    },
    voiceModifiers: { speedDelta: 0.0, stabilityDelta: 0.0, styleDelta: 0.0 },
    voiceTags: {
      hook: '[engaging]',
      body: '[steady]',
      cta: '[steady]'
    }
  },
  cinematic: {
    key: 'cinematic',
    order: 1,
    label: 'Cinematográficos',
    scriptDirective: {
      tone: 'dramatic, evocative, atmospheric, story-driven',
      pacing: 'dramatic_arc',
      hookStyle: 'high-stakes scene or emotionally charged opening',
      ctaStyle: 'resonant final image + follow for more'
    },
    visualDirective: {
      preferredMediaMode: 'mixed',
      motionIntensity: 'cinematic_sweep',
      compositionHint:
        'cinema lighting, shallow depth of field, wide atmospheric framing'
    },
    renderDirective: {
      cameraMotion: 'cinematic_dolly',
      colorMood: 'rich_cinema',
      eqFilter: null
    },
    musicDirective: {
      category: 'cinematic',
      baseVolume: 0.21,
      duckingEnabled: true,
      fadeOutSeconds: 2.5
    },
    subtitlePresetKey: 'cinematic',
    voiceSettings: {
      speed: 0.96,
      stability: 0.43,
      style: 0.34,
      similarity_boost: 0.78,
      use_speaker_boost: true
    },
    voiceModifiers: { speedDelta: -0.03, stabilityDelta: -0.05, styleDelta: 0.1 },
    voiceTags: {
      hook: '[dramatic, atmospheric] [emphasis]',
      body: '[measured] [tense]',
      cta: '[low, slowly] [pause]'
    }
  },
  educational: {
    key: 'educational',
    order: 2,
    label: 'Educativos y explicativos',
    scriptDirective: {
      tone: 'clear, structured, informative, accessible',
      pacing: 'steady_explained',
      hookStyle: 'counterintuitive fact or big-picture question',
      ctaStyle: 'takeaway summary + prompt to follow or explore more'
    },
    visualDirective: {
      preferredMediaMode: 'mixed',
      motionIntensity: 'controlled_clarity',
      compositionHint:
        'scene-organized visuals, diagrams/icons clarity, clean focal hierarchy'
    },
    renderDirective: {
      cameraMotion: 'smooth_pan_zoom',
      colorMood: 'crisp_informative',
      eqFilter: null
    },
    musicDirective: {
      category: 'educational',
      baseVolume: 0.19,
      duckingEnabled: true,
      fadeOutSeconds: 2
    },
    subtitlePresetKey: 'educational',
    voiceSettings: {
      speed: 0.97,
      stability: 0.56,
      style: 0.15,
      similarity_boost: 0.8,
      use_speaker_boost: true
    },
    voiceModifiers: { speedDelta: -0.02, stabilityDelta: 0.05, styleDelta: -0.04 },
    voiceTags: {
      hook: '[clear, engaging]',
      body: '[articulate, steady] [emphasis]',
      cta: '[clear, encouraging]'
    }
  },
  storytelling: {
    key: 'storytelling',
    order: 3,
    label: 'Storytelling y narrativos',
    scriptDirective: {
      tone: 'narrative-driven with beginning, development and resolution',
      pacing: 'dramatic_arc',
      hookStyle: 'compelling premise, conflict or mystery hook',
      ctaStyle: 'memorable resolution or next-chapter cliffhanger'
    },
    visualDirective: {
      preferredMediaMode: 'mixed',
      motionIntensity: 'tense_cinema',
      compositionHint:
        'character and setting continuity, narrative progression, atmospheric depth'
    },
    renderDirective: {
      cameraMotion: 'cinematic_dolly',
      colorMood: 'series_moody',
      eqFilter: null
    },
    musicDirective: {
      category: 'storytelling',
      baseVolume: 0.2,
      duckingEnabled: true,
      fadeOutSeconds: 2.5
    },
    subtitlePresetKey: 'netflix',
    voiceSettings: {
      speed: 0.97,
      stability: 0.44,
      style: 0.3,
      similarity_boost: 0.78,
      use_speaker_boost: true
    },
    voiceModifiers: { speedDelta: -0.02, stabilityDelta: -0.04, styleDelta: 0.08 },
    voiceTags: {
      hook: '[dramatic, hooked] [emphasis]',
      body: '[measured, engaging] [clear]',
      cta: '[intriguing, steady]'
    }
  },
  animated_entertainment: {
    key: 'animated_entertainment',
    order: 4,
    label: 'Animación y entretenimiento',
    scriptDirective: {
      tone: 'expressive, lively, character-driven and entertaining',
      pacing: 'fast_snappy',
      hookStyle: 'playful, bold or visually dynamic opening',
      ctaStyle: 'fun closing beat + follow for more episodes'
    },
    visualDirective: {
      preferredMediaMode: 'mixed',
      motionIntensity: 'dynamic',
      compositionHint:
        'stylized characters, expressive staging, visual continuity per animation medium'
    },
    renderDirective: {
      cameraMotion: 'dynamic_punch',
      colorMood: 'vibrant_social',
      eqFilter: null
    },
    musicDirective: {
      category: 'animated_entertainment',
      baseVolume: 0.21,
      duckingEnabled: true,
      fadeOutSeconds: 1.5
    },
    subtitlePresetKey: 'tiktok_viral',
    voiceSettings: {
      speed: 1.04,
      stability: 0.43,
      style: 0.32,
      similarity_boost: 0.78,
      use_speaker_boost: true
    },
    voiceModifiers: { speedDelta: 0.04, stabilityDelta: -0.05, styleDelta: 0.1 },
    voiceTags: {
      hook: '[upbeat, engaging] [emphasis]',
      body: '[energetic, conversational]',
      cta: '[engaging, natural]'
    }
  },
  viral_social: {
    key: 'viral_social',
    order: 5,
    label: 'Redes sociales y contenido viral',
    scriptDirective: {
      tone: 'punchy, fast-paced, conversational and high-retention',
      pacing: 'rapid_escalation',
      hookStyle: 'immediate pattern-interrupt in the first 2 seconds',
      ctaStyle: 'fast loop, comment prompt or follow push'
    },
    visualDirective: {
      preferredMediaMode: 'mixed',
      motionIntensity: 'high_energy',
      compositionHint:
        'frequent visual shifts, bold focal subject, tight short-form framing'
    },
    renderDirective: {
      cameraMotion: 'high_energy_zoom',
      colorMood: 'punchy_high_contrast',
      eqFilter: null
    },
    musicDirective: {
      category: 'viral_social',
      baseVolume: 0.22,
      duckingEnabled: true,
      fadeOutSeconds: 1.5
    },
    subtitlePresetKey: 'mr_beast',
    voiceSettings: {
      speed: 1.06,
      stability: 0.42,
      style: 0.36,
      similarity_boost: 0.78,
      use_speaker_boost: true
    },
    voiceModifiers: { speedDelta: 0.05, stabilityDelta: -0.04, styleDelta: 0.12 },
    voiceTags: {
      hook: '[high energy, punchy] [emphasis]',
      body: '[fast, exciting] [emphasis]',
      cta: '[energetic, direct]'
    }
  },
  motivational: {
    key: 'motivational',
    order: 6,
    label: 'Motivacionales e inspiracionales',
    scriptDirective: {
      tone: 'emotional, uplifting, resolute and progressive',
      pacing: 'dramatic_arc',
      hookStyle: 'resonant truth, mindset shift or uphill challenge',
      ctaStyle: 'empowering closing takeaway + follow for daily inspiration'
    },
    visualDirective: {
      preferredMediaMode: 'mixed',
      motionIntensity: 'cinematic_sweep',
      compositionHint:
        'aspirational imagery, rising light/momentum, strong focal presence'
    },
    renderDirective: {
      cameraMotion: 'cinematic_dolly',
      colorMood: 'warm_editorial',
      eqFilter: null
    },
    musicDirective: {
      category: 'motivational',
      baseVolume: 0.21,
      duckingEnabled: true,
      fadeOutSeconds: 2.5
    },
    subtitlePresetKey: 'cinematic',
    voiceSettings: {
      speed: 0.96,
      stability: 0.43,
      style: 0.34,
      similarity_boost: 0.78,
      use_speaker_boost: true
    },
    voiceModifiers: { speedDelta: -0.03, stabilityDelta: -0.05, styleDelta: 0.1 },
    voiceTags: {
      hook: '[dramatic, atmospheric] [emphasis]',
      body: '[measured] [tense]',
      cta: '[low, slowly] [pause]'
    }
  },
  tech_futuristic: {
    key: 'tech_futuristic',
    order: 7,
    label: 'Tecnológicos y futuristas',
    scriptDirective: {
      tone: 'sharp, forward-looking, analytical and futuristic',
      pacing: 'crisp_modern',
      hookStyle: 'technological shift, AI breakthrough or future scenario',
      ctaStyle: 'forward-looking insight + follow for tech breakdowns'
    },
    visualDirective: {
      preferredMediaMode: 'mixed',
      motionIntensity: 'crisp_tech',
      compositionHint:
        'futuristic environments, digital/data motifs, sharp contrast'
    },
    renderDirective: {
      cameraMotion: 'tech_pan_zoom',
      colorMood: 'clean_futuristic',
      eqFilter: null
    },
    musicDirective: {
      category: 'tech_futuristic',
      baseVolume: 0.19,
      duckingEnabled: true,
      fadeOutSeconds: 2
    },
    subtitlePresetKey: 'tech_modern',
    voiceSettings: {
      speed: 1.01,
      stability: 0.5,
      style: 0.22,
      similarity_boost: 0.78,
      use_speaker_boost: true
    },
    voiceModifiers: { speedDelta: 0.02, stabilityDelta: 0.0, styleDelta: 0.04 },
    voiceTags: {
      hook: '[crisp, forward-looking] [emphasis]',
      body: '[clear, articulate] [steady]',
      cta: '[confident, direct]'
    }
  },
  travel_nature: {
    key: 'travel_nature',
    order: 8,
    label: 'Viajes, naturaleza y experiencias',
    scriptDirective: {
      tone: 'immersive, observational, experiential and evocative',
      pacing: 'measured_investigative',
      hookStyle: 'evocative landscape, place or journey moment',
      ctaStyle: 'inviting travel/nature reflection + follow for more destinations'
    },
    visualDirective: {
      preferredMediaMode: 'mixed',
      motionIntensity: 'authentic_documentary',
      compositionHint:
        'wide landscapes, aerial/environmental scale, smooth transitions'
    },
    renderDirective: {
      cameraMotion: 'documentary_pan',
      colorMood: 'authentic_film',
      eqFilter: null
    },
    musicDirective: {
      category: 'travel_nature',
      baseVolume: 0.2,
      duckingEnabled: true,
      fadeOutSeconds: 2.5
    },
    subtitlePresetKey: 'documentary',
    voiceSettings: {
      speed: 0.95,
      stability: 0.52,
      style: 0.22,
      similarity_boost: 0.8,
      use_speaker_boost: true
    },
    voiceModifiers: { speedDelta: -0.04, stabilityDelta: 0.02, styleDelta: 0.04 },
    voiceTags: {
      hook: '[calm, investigative] [emphasis]',
      body: '[measured, steady] [clear]',
      cta: '[reflective, steady]'
    }
  },
  corporate_pro: {
    key: 'corporate_pro',
    order: 9,
    label: 'Corporativos y profesionales',
    scriptDirective: {
      tone: 'formal, structured, credible and business-focused',
      pacing: 'steady_explained',
      hookStyle: 'clear business objective, market opportunity or core value',
      ctaStyle: 'professional next step or organizational takeaway'
    },
    visualDirective: {
      preferredMediaMode: 'mixed',
      motionIntensity: 'controlled_clarity',
      compositionHint:
        'clean layout, consistent color palette, structured visual clarity'
    },
    renderDirective: {
      cameraMotion: 'smooth_pan_zoom',
      colorMood: 'clean_neutral',
      eqFilter: null
    },
    musicDirective: {
      category: 'corporate_pro',
      baseVolume: 0.16,
      duckingEnabled: true,
      fadeOutSeconds: 2
    },
    subtitlePresetKey: 'educational',
    voiceSettings: {
      speed: 0.96,
      stability: 0.55,
      style: 0.12,
      similarity_boost: 0.78,
      use_speaker_boost: true
    },
    voiceModifiers: { speedDelta: -0.01, stabilityDelta: 0.04, styleDelta: -0.05 },
    voiceTags: {
      hook: '[calm, clear] [measured]',
      body: '[serene, steady] [unhurried]',
      cta: '[calm, intentional]'
    }
  },
  horror_mystery: {
    key: 'horror_mystery',
    order: 10,
    label: 'Terror y misterio',
    scriptDirective: {
      tone: 'eerie, suspenseful, tense and unsettling',
      pacing: 'slow_suspense',
      hookStyle: 'chilling premise, unexplained event or eerie detail',
      ctaStyle: 'lingering suspense hook + follow for more dark stories'
    },
    visualDirective: {
      preferredMediaMode: 'mixed',
      motionIntensity: 'tense_cinema',
      compositionHint:
        'low-key shadows, moody contrast, eerie atmosphere and tight framing'
    },
    renderDirective: {
      cameraMotion: 'slow_drift',
      colorMood: 'series_moody',
      eqFilter: null
    },
    musicDirective: {
      category: 'horror_mystery',
      baseVolume: 0.2,
      duckingEnabled: true,
      fadeOutSeconds: 2.5
    },
    subtitlePresetKey: 'netflix',
    voiceSettings: {
      speed: 0.94,
      stability: 0.4,
      style: 0.38,
      similarity_boost: 0.78,
      use_speaker_boost: true
    },
    voiceModifiers: { speedDelta: -0.04, stabilityDelta: -0.06, styleDelta: 0.12 },
    voiceTags: {
      hook: '[dark narrator voice] [emphasis]',
      body: '[measured, steady] [low, eerie]',
      cta: '[whisper, slowly] [lower tone]'
    }
  },
  humor_comedy: {
    key: 'humor_comedy',
    order: 11,
    label: 'Humor y comedia',
    scriptDirective: {
      tone: 'lighthearted, witty, playful and punchy',
      pacing: 'fast_snappy',
      hookStyle: 'funny everyday observation, comedic twist or relatable joke',
      ctaStyle: 'lighthearted punchline + tag or follow for more laughs'
    },
    visualDirective: {
      preferredMediaMode: 'mixed',
      motionIntensity: 'dynamic',
      compositionHint:
        'expressive reactions, comedic timing, clear visual gags and framing'
    },
    renderDirective: {
      cameraMotion: 'dynamic_punch',
      colorMood: 'vibrant_social',
      eqFilter: null
    },
    musicDirective: {
      category: 'humor_comedy',
      baseVolume: 0.2,
      duckingEnabled: true,
      fadeOutSeconds: 1.5
    },
    subtitlePresetKey: 'tiktok_viral',
    voiceSettings: {
      speed: 1.05,
      stability: 0.44,
      style: 0.34,
      similarity_boost: 0.78,
      use_speaker_boost: true
    },
    voiceModifiers: { speedDelta: 0.04, stabilityDelta: -0.04, styleDelta: 0.1 },
    voiceTags: {
      hook: '[upbeat, engaging] [emphasis]',
      body: '[energetic, conversational]',
      cta: '[engaging, natural]'
    }
  },
  biographies: {
    key: 'biographies',
    order: 12,
    label: 'Biografías e historia personal',
    scriptDirective: {
      tone: 'reflective, chronological, human and engaging',
      pacing: 'measured_investigative',
      hookStyle: 'turning point, defining struggle or lesser-known life moment',
      ctaStyle: 'lasting legacy takeaway + follow for more life stories'
    },
    visualDirective: {
      preferredMediaMode: 'mixed',
      motionIntensity: 'authentic_documentary',
      compositionHint:
        'period-appropriate scenes, editorial portraits, atmospheric transitions'
    },
    renderDirective: {
      cameraMotion: 'documentary_pan',
      colorMood: 'authentic_film',
      eqFilter: null
    },
    musicDirective: {
      category: 'biographies',
      baseVolume: 0.19,
      duckingEnabled: true,
      fadeOutSeconds: 2.5
    },
    subtitlePresetKey: 'documentary',
    voiceSettings: {
      speed: 0.96,
      stability: 0.51,
      style: 0.24,
      similarity_boost: 0.8,
      use_speaker_boost: true
    },
    voiceModifiers: { speedDelta: -0.02, stabilityDelta: 0.02, styleDelta: 0.04 },
    voiceTags: {
      hook: '[calm, investigative] [emphasis]',
      body: '[measured, steady] [clear]',
      cta: '[reflective, steady]'
    }
  },
  finance_business: {
    key: 'finance_business',
    order: 13,
    label: 'Finanzas y negocios',
    scriptDirective: {
      tone: 'clear, pragmatic, analytical and trustworthy',
      pacing: 'steady_explained',
      hookStyle: 'money habit, market insight or common financial mistake',
      ctaStyle: 'practical next step + follow for finance breakdowns'
    },
    visualDirective: {
      preferredMediaMode: 'mixed',
      motionIntensity: 'controlled_clarity',
      compositionHint:
        'clean data visuals, organized concepts, sharp focus and clarity'
    },
    renderDirective: {
      cameraMotion: 'smooth_pan_zoom',
      colorMood: 'crisp_informative',
      eqFilter: null
    },
    musicDirective: {
      category: 'finance_business',
      baseVolume: 0.17,
      duckingEnabled: true,
      fadeOutSeconds: 2
    },
    subtitlePresetKey: 'educational',
    voiceSettings: {
      speed: 0.98,
      stability: 0.55,
      style: 0.16,
      similarity_boost: 0.78,
      use_speaker_boost: true
    },
    voiceModifiers: { speedDelta: -0.01, stabilityDelta: 0.04, styleDelta: -0.03 },
    voiceTags: {
      hook: '[clear, engaging]',
      body: '[articulate, steady] [emphasis]',
      cta: '[confident, direct]'
    }
  },
  reviews_comparisons: {
    key: 'reviews_comparisons',
    order: 14,
    label: 'Reviews y comparativas',
    scriptDirective: {
      tone: 'candid, structured, comparative and practical',
      pacing: 'steady_explained',
      hookStyle: 'honest verdict upfront or head-to-head comparison premise',
      ctaStyle: 'who it is best for + comment what to compare next'
    },
    visualDirective: {
      preferredMediaMode: 'mixed',
      motionIntensity: 'controlled_clarity',
      compositionHint:
        'side-by-side clarity, clear subject inspection, structured framing'
    },
    renderDirective: {
      cameraMotion: 'smooth_pan_zoom',
      colorMood: 'clean_neutral',
      eqFilter: null
    },
    musicDirective: {
      category: 'reviews_comparisons',
      baseVolume: 0.18,
      duckingEnabled: true,
      fadeOutSeconds: 2
    },
    subtitlePresetKey: 'educational',
    voiceSettings: {
      speed: 0.99,
      stability: 0.53,
      style: 0.18,
      similarity_boost: 0.78,
      use_speaker_boost: true
    },
    voiceModifiers: { speedDelta: 0.0, stabilityDelta: 0.03, styleDelta: -0.02 },
    voiceTags: {
      hook: '[clear, engaging]',
      body: '[articulate, steady] [emphasis]',
      cta: '[clear, encouraging]'
    }
  },
  minimalist: {
    key: 'minimalist',
    order: 15,
    label: 'Minimalista',
    scriptDirective: {
      tone: 'calm, concise, intentional and unhurried',
      pacing: 'slow_deliberate',
      hookStyle: 'single crisp observation or quiet paradox',
      ctaStyle: 'short, understated closing thought'
    },
    visualDirective: {
      preferredMediaMode: 'static_only',
      motionIntensity: 'subtle',
      compositionHint: 'generous negative space, clean lines, minimal clutter'
    },
    renderDirective: {
      cameraMotion: 'slow_drift',
      colorMood: 'clean_neutral',
      eqFilter: null
    },
    musicDirective: {
      category: 'minimalist',
      baseVolume: 0.16,
      duckingEnabled: true,
      fadeOutSeconds: 2.5
    },
    subtitlePresetKey: 'minimalist',
    voiceSettings: {
      speed: 0.96,
      stability: 0.55,
      style: 0.12,
      similarity_boost: 0.78,
      use_speaker_boost: true
    },
    voiceModifiers: { speedDelta: -0.01, stabilityDelta: 0.04, styleDelta: -0.05 },
    voiceTags: {
      hook: '[calm, clear] [measured]',
      body: '[serene, steady] [unhurried]',
      cta: '[calm, intentional]'
    }
  }
};

// Studio Lite additions reuse established media and voice capabilities.
Object.assign(PRESETS, {
  how_to_tutorials: {
    ...PRESETS.educational,
    key: 'how_to_tutorials',
    order: 16,
    label: 'Guías y tutoriales',
    studioLiteOnly: true,
    scriptDirective: {
      tone: 'practical, clear and instructional: state the outcome, demonstrate steps in dependency order and show how to check the result',
      pacing: 'steady_explained',
      hookStyle: 'show the task outcome and any supplied prerequisites',
      ctaStyle: 'recap the result and suggest one relevant next action when requested'
    },
    visualDirective: {
      ...PRESETS.educational.visualDirective,
      compositionHint: 'keep the active step and its inputs in clear view; frame the result so it can be checked'
    },
    renderDirective: {
      ...PRESETS.educational.renderDirective,
      cameraMotion: 'explainer_pull'
    },
    musicDirective: {
      ...PRESETS.educational.musicDirective,
      category: 'how_to_tutorials'
    }
  },
  documentary_informative: {
    ...PRESETS.biographies,
    key: 'documentary_informative',
    order: 17,
    label: 'Documental e informativo',
    studioLiteOnly: true,
    scriptDirective: {
      tone: 'neutral and evidence-led: establish context, attribute supplied facts, distinguish uncertainty from evidence and avoid invented quotes or events',
      pacing: 'measured_investigative',
      hookStyle: 'pose a factual question or establish the subject and context',
      ctaStyle: 'close with what the evidence supports and preserve meaningful uncertainty'
    },
    visualDirective: {
      ...PRESETS.biographies.visualDirective,
      compositionHint: 'use observational framing; distinguish illustrative reconstructions from evidence'
    },
    renderDirective: {
      ...PRESETS.biographies.renderDirective,
      cameraMotion: 'documentary_glide'
    },
    musicDirective: {
      ...PRESETS.biographies.musicDirective,
      category: 'documentary_informative'
    }
  },
  marketing_promotional: {
    ...PRESETS.corporate_pro,
    key: 'marketing_promotional',
    order: 18,
    label: 'Marketing y promoción',
    studioLiteOnly: true,
    scriptDirective: {
      tone: 'concise and benefit-led: connect an audience need to the supplied offer, support benefits with provided evidence and avoid invented claims or urgency',
      pacing: PRESETS.viral_social.scriptDirective.pacing,
      hookStyle: 'establish the audience need or the offer’s documented benefit',
      ctaStyle: 'offer one clear next action when the selected narration structure calls for it'
    },
    visualDirective: {
      ...PRESETS.corporate_pro.visualDirective,
      compositionHint: 'keep the product or service recognizable and illustrate its supplied benefit with a clear focal point'
    },
    renderDirective: {
      ...PRESETS.corporate_pro.renderDirective,
      cameraMotion: 'smooth_drift'
    },
    musicDirective: {
      ...PRESETS.corporate_pro.musicDirective,
      category: 'marketing_promotional'
    }
  }
});

// Derived maps from PRESETS so legacy consumers keep working without duplication
const BASE_PRESET_MODIFIERS = Object.fromEntries(
  Object.entries(PRESETS).map(([key, entry]) => [key, entry.voiceModifiers])
);

const PRESET_VOICE_SETTINGS = Object.fromEntries(
  Object.entries(PRESETS).map(([key, entry]) => [key, entry.voiceSettings])
);

const PRESET_VOICE_TAGS = Object.fromEntries(
  Object.entries(PRESETS).map(([key, entry]) => [key, entry.voiceTags])
);

const PRESET_ALIASES = {
  tiktok: 'viral_social',
  tiktok_viral: 'viral_social',
  viral: 'viral_social',
  redes_sociales: 'viral_social',
  redes_sociales_y_contenido_viral: 'viral_social',
  social_and_viral: 'viral_social',
  instagram_reels: 'viral_social',
  youtube_shorts: 'viral_social',
  fast_facts: 'viral_social',
  trending_edit: 'viral_social',
  mrbeast: 'viral_social',
  mr_beast: 'viral_social',
  'tech-modern': 'tech_futuristic',
  tech_modern: 'tech_futuristic',
  tech: 'tech_futuristic',
  tecnologicos: 'tech_futuristic',
  tecnologicos_y_futuristas: 'tech_futuristic',
  technology_and_futuristic: 'tech_futuristic',
  futuristic_technology: 'tech_futuristic',
  cyberpunk: 'tech_futuristic',
  ai_and_innovation: 'tech_futuristic',
  'ai_&_innovation': 'tech_futuristic',
  digital_world: 'tech_futuristic',
  netflix: 'storytelling',
  storytelling_and_narrative: 'storytelling',
  storytelling_y_narrativos: 'storytelling',
  narrative: 'storytelling',
  epic_story: 'storytelling',
  fantasy_adventure: 'storytelling',
  emotional_story: 'storytelling',
  historical_story: 'storytelling',
  documental: 'travel_nature',
  documentary: 'travel_nature',
  doc: 'travel_nature',
  travel_and_nature: 'travel_nature',
  viajes: 'travel_nature',
  viajes_naturaleza_y_experiencias: 'travel_nature',
  travel: 'travel_nature',
  nature: 'travel_nature',
  travel_cinematic: 'travel_nature',
  nature_documentary: 'travel_nature',
  adventure: 'travel_nature',
  city_exploration: 'travel_nature',
  wildlife_documentary: 'travel_nature',
  sci_fi_documentary: 'travel_nature',
  cine: 'cinematic',
  dramatic: 'cinematic',
  cinematographic: 'cinematic',
  cinematografico: 'cinematic',
  cinematograficos: 'cinematic',
  cinematic_documentary: 'cinematic',
  epic_cinematic: 'cinematic',
  film_noir: 'cinematic',
  golden_hour: 'cinematic',
  dramatic_storytelling: 'cinematic',
  educativo: 'educational',
  educativos: 'educational',
  educativos_y_explicativos: 'educational',
  educational_and_explanatory: 'educational',
  explainer: 'educational',
  educational_explainer: 'educational',
  science_explained: 'educational',
  history_explained: 'educational',
  animated_infographic: 'educational',
  whiteboard_explanation: 'educational',
  animation_and_entertainment: 'animated_entertainment',
  animacion: 'animated_entertainment',
  animacion_y_entretenimiento: 'animated_entertainment',
  animation: 'animated_entertainment',
  anime_cinematic: 'animated_entertainment',
  '3d_animated_story': 'animated_entertainment',
  cartoon_comedy: 'animated_entertainment',
  manga_action: 'animated_entertainment',
  claymation_story: 'animated_entertainment',
  motivational_and_inspirational: 'motivational',
  motivacionales: 'motivational',
  motivacionales_e_inspiracionales: 'motivational',
  inspirational: 'motivational',
  motivational_speech: 'motivational',
  success_mindset: 'motivational',
  life_lessons: 'motivational',
  inspirational_journey: 'motivational',
  corporate_and_business: 'corporate_pro',
  corporativos: 'corporate_pro',
  corporativos_y_profesionales: 'corporate_pro',
  corporate: 'corporate_pro',
  corporate_presentation: 'corporate_pro',
  business_overview: 'corporate_pro',
  startup_pitch: 'corporate_pro',
  professional_training: 'corporate_pro',
  company_profile: 'corporate_pro',
  minimalista: 'minimalist',
  // Terror y misterio
  terror: 'horror_mystery',
  terror_y_misterio: 'horror_mystery',
  horror: 'horror_mystery',
  dark_mystery: 'horror_mystery',
  'dark-mystery': 'horror_mystery',
  mystery: 'horror_mystery',
  suspense: 'horror_mystery',
  true_crime: 'horror_mystery',
  // Humor y comedia
  humor: 'humor_comedy',
  humor_y_comedia: 'humor_comedy',
  comedia: 'humor_comedy',
  comedy: 'humor_comedy',
  funny: 'humor_comedy',
  // Biografías
  biografia: 'biographies',
  biografias: 'biographies',
  biografias_e_historia_personal: 'biographies',
  biography: 'biographies',
  bio: 'biographies',
  // Finanzas y negocios
  finanzas: 'finance_business',
  finanzas_y_negocios: 'finance_business',
  finance: 'finance_business',
  personal_finance: 'finance_business',
  investing: 'finance_business',
  // Reviews y comparativas
  review: 'reviews_comparisons',
  reviews: 'reviews_comparisons',
  reviews_y_comparativas: 'reviews_comparisons',
  comparativa: 'reviews_comparisons',
  comparativas: 'reviews_comparisons',
  comparison: 'reviews_comparisons',
  comparisons: 'reviews_comparisons',
  unboxing: 'reviews_comparisons'
};

function resolvePresetKey(rawPreset = PRESET_DEFAULTS.defaultPresetKey) {
  const fallbackKey = PRESET_DEFAULTS.defaultPresetKey || 'default';
  const cleaned = String(rawPreset ?? fallbackKey)
    .trim()
    .toLowerCase()
    .replace(/&/g, 'and')
    .replace(/[^a-z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '');

  if (!cleaned) {
    return Object.prototype.hasOwnProperty.call(PRESETS, fallbackKey)
      ? fallbackKey
      : 'default';
  }

  const aliased =
    PRESET_ALIASES[cleaned] ||
    PRESET_ALIASES[cleaned.replace(/_/g, '-')] ||
    PRESET_ALIASES[cleaned.replace(/-/g, '_')] ||
    cleaned;

  if (Object.prototype.hasOwnProperty.call(PRESETS, aliased)) {
    return aliased;
  }

  return Object.prototype.hasOwnProperty.call(PRESETS, fallbackKey)
    ? fallbackKey
    : 'default';
}

// Merged preset categories and sub-preset variants aligned with base presets
const PRESET_CATEGORIES = {
  cinematographic: {
    key: 'cinematographic',
    label: 'Cinematographic',
    basePreset: 'cinematic',
    description:
      'Cinema lighting, depth of field, smooth camera movements, curated composition, elegant transitions, and emotional music.',
    subPresets: [
      'Cinematic Documentary',
      'Epic Cinematic',
      'Film Noir',
      'Golden Hour',
      'Dramatic Storytelling'
    ]
  },
  educational_and_explanatory: {
    key: 'educational_and_explanatory',
    label: 'Educational & Explanatory',
    basePreset: 'educational',
    description:
      'Scene-organized information, charts, diagrams, highlighted text, clear narration, and pacing designed for easy learning.',
    subPresets: [
      'Educational Explainer',
      'Science Explained',
      'History Explained',
      'Animated Infographic',
      'Whiteboard Explanation'
    ]
  },
  storytelling_and_narrative: {
    key: 'storytelling_and_narrative',
    label: 'Storytelling & Narrative',
    basePreset: 'storytelling',
    description:
      'Setup, rising action, and resolution with character and setting continuity, narrative music, and pacing shifts to sustain engagement.',
    subPresets: [
      'Epic Story',
      'Fantasy Adventure',
      'Emotional Story',
      'Mystery',
      'Historical Story'
    ]
  },
  animation_and_entertainment: {
    key: 'animation_and_entertainment',
    label: 'Animation & Entertainment',
    basePreset: 'animated_entertainment',
    description:
      'Stylized characters, expressive staging, dynamic motion, visual continuity, and signature effects for each animation style.',
    subPresets: [
      'Anime Cinematic',
      '3D Animated Story',
      'Cartoon Comedy',
      'Manga Action',
      'Claymation Story'
    ]
  },
  social_and_viral: {
    key: 'social_and_viral',
    label: 'Social & Viral',
    basePreset: 'viral_social',
    description:
      'Immediate hook, fast cuts, eye-catching captions, frequent visual shifts, high-energy music, and strong CTA.',
    subPresets: [
      'TikTok Viral',
      'Instagram Reels',
      'YouTube Shorts',
      'Fast Facts',
      'Trending Edit'
    ]
  },
  motivational_and_inspirational: {
    key: 'motivational_and_inspirational',
    label: 'Motivational & Inspirational',
    basePreset: 'motivational',
    description:
      'Emotional narration, rising music, aspirational imagery, standout lines, and progressive momentum.',
    subPresets: [
      'Motivational Speech',
      'Success Mindset',
      'Life Lessons',
      'Inspirational Journey'
    ]
  },
  technology_and_futuristic: {
    key: 'technology_and_futuristic',
    label: 'Technology & Futuristic',
    basePreset: 'tech_futuristic',
    description:
      'Neon lighting, digital interfaces, tech effects, data animations, futuristic environments, and electronic music.',
    subPresets: [
      'Futuristic Technology',
      'Cyberpunk',
      'AI & Innovation',
      'Sci-Fi Documentary',
      'Digital World'
    ]
  },
  travel_and_nature: {
    key: 'travel_and_nature',
    label: 'Travel & Nature',
    basePreset: 'travel_nature',
    description:
      'Wide shots, aerial views, fluid camera movement, scenic landscapes, ambient music, and smooth transitions.',
    subPresets: [
      'Travel Cinematic',
      'Nature Documentary',
      'Adventure',
      'City Exploration',
      'Wildlife Documentary'
    ]
  },
  corporate_and_business: {
    key: 'corporate_and_business',
    label: 'Corporate & Business',
    basePreset: 'corporate_pro',
    description:
      'Clean design, professional typography, consistent colors, data visuals, formal narration, and structured clarity.',
    subPresets: [
      'Corporate Presentation',
      'Business Overview',
      'Startup Pitch',
      'Professional Training',
      'Company Profile'
    ]
  }
};

const PRESET_VARIANTS = {
  cinematic_documentary: {
    key: 'cinematic_documentary',
    label: 'Cinematic Documentary',
    category: 'cinematographic',
    basePreset: 'travel_nature',
    visualStyle: 'realistic',
    motion: 'documentary_glide'
  },
  epic_cinematic: {
    key: 'epic_cinematic',
    label: 'Epic Cinematic',
    category: 'cinematographic',
    basePreset: 'cinematic',
    visualStyle: 'realistic',
    motion: 'epic_sweep'
  },
  film_noir: {
    key: 'film_noir',
    label: 'Film Noir',
    category: 'cinematographic',
    basePreset: 'horror_mystery',
    visualStyle: 'realistic',
    motion: 'noir_drift'
  },
  golden_hour: {
    key: 'golden_hour',
    label: 'Golden Hour',
    category: 'cinematographic',
    basePreset: 'cinematic',
    visualStyle: 'realistic',
    motion: 'golden_dolly'
  },
  dramatic_storytelling: {
    key: 'dramatic_storytelling',
    label: 'Dramatic Storytelling',
    category: 'cinematographic',
    basePreset: 'cinematic',
    visualStyle: 'realistic',
    motion: 'dramatic_push'
  },
  educational_explainer: {
    key: 'educational_explainer',
    label: 'Educational Explainer',
    category: 'educational_and_explanatory',
    basePreset: 'educational',
    visualStyle: 'minimalist_flat',
    motion: 'explainer_pull'
  },
  science_explained: {
    key: 'science_explained',
    label: 'Science Explained',
    category: 'educational_and_explanatory',
    basePreset: 'educational',
    visualStyle: 'minimalist_flat',
    motion: 'science_reveal'
  },
  history_explained: {
    key: 'history_explained',
    label: 'History Explained',
    category: 'educational_and_explanatory',
    basePreset: 'biographies',
    visualStyle: 'retro_vintage',
    motion: 'history_pan'
  },
  animated_infographic: {
    key: 'animated_infographic',
    label: 'Animated Infographic',
    category: 'educational_and_explanatory',
    basePreset: 'educational',
    visualStyle: 'minimalist_flat',
    motion: 'infographic_step'
  },
  whiteboard_explanation: {
    key: 'whiteboard_explanation',
    label: 'Whiteboard Explanation',
    category: 'educational_and_explanatory',
    basePreset: 'educational',
    visualStyle: 'minimalist_flat',
    motion: 'whiteboard_pan'
  },
  epic_story: {
    key: 'epic_story',
    label: 'Epic Story',
    category: 'storytelling_and_narrative',
    basePreset: 'cinematic',
    visualStyle: 'realistic',
    motion: 'epic_sweep'
  },
  fantasy_adventure: {
    key: 'fantasy_adventure',
    label: 'Fantasy Adventure',
    category: 'storytelling_and_narrative',
    basePreset: 'storytelling',
    visualStyle: 'cartoon_2d',
    motion: 'adventure_drift'
  },
  emotional_story: {
    key: 'emotional_story',
    label: 'Emotional Story',
    category: 'storytelling_and_narrative',
    basePreset: 'cinematic',
    visualStyle: 'realistic',
    motion: 'emotional_push'
  },
  mystery: {
    key: 'mystery',
    label: 'Mystery',
    category: 'storytelling_and_narrative',
    basePreset: 'horror_mystery',
    visualStyle: 'realistic',
    motion: 'noir_drift'
  },
  historical_story: {
    key: 'historical_story',
    label: 'Historical Story',
    category: 'storytelling_and_narrative',
    basePreset: 'biographies',
    visualStyle: 'retro_vintage',
    motion: 'history_pan'
  },
  anime_cinematic: {
    key: 'anime_cinematic',
    label: 'Anime Cinematic',
    category: 'animation_and_entertainment',
    basePreset: 'cinematic',
    visualStyle: 'cartoon_2d',
    motion: 'anime_glide'
  },
  '3d_animated_story': {
    key: '3d_animated_story',
    label: '3D Animated Story',
    category: 'animation_and_entertainment',
    basePreset: 'educational',
    visualStyle: 'cartoon_2d',
    motion: '3d_orbit'
  },
  cartoon_comedy: {
    key: 'cartoon_comedy',
    label: 'Cartoon Comedy',
    category: 'animation_and_entertainment',
    basePreset: 'humor_comedy',
    visualStyle: 'cartoon_2d',
    motion: 'comedy_pop'
  },
  manga_action: {
    key: 'manga_action',
    label: 'Manga Action',
    category: 'animation_and_entertainment',
    basePreset: 'viral_social',
    visualStyle: 'cartoon_2d',
    motion: 'action_punch'
  },
  claymation_story: {
    key: 'claymation_story',
    label: 'Claymation Story',
    category: 'animation_and_entertainment',
    basePreset: 'minimalist',
    visualStyle: 'cartoon_2d',
    motion: 'clay_wobble'
  },
  tiktok_viral: {
    key: 'tiktok_viral',
    label: 'TikTok Viral',
    category: 'social_and_viral',
    basePreset: 'viral_social',
    visualStyle: 'cartoon_2d',
    motion: 'viral_snap'
  },
  instagram_reels: {
    key: 'instagram_reels',
    label: 'Instagram Reels',
    category: 'social_and_viral',
    basePreset: 'viral_social',
    visualStyle: 'realistic',
    motion: 'viral_snap'
  },
  youtube_shorts: {
    key: 'youtube_shorts',
    label: 'YouTube Shorts',
    category: 'social_and_viral',
    basePreset: 'viral_social',
    visualStyle: 'realistic',
    motion: 'shorts_punch'
  },
  fast_facts: {
    key: 'fast_facts',
    label: 'Fast Facts',
    category: 'social_and_viral',
    basePreset: 'viral_social',
    visualStyle: 'minimalist_flat',
    motion: 'fast_pan'
  },
  trending_edit: {
    key: 'trending_edit',
    label: 'Trending Edit',
    category: 'social_and_viral',
    basePreset: 'viral_social',
    visualStyle: 'realistic',
    motion: 'viral_snap'
  },
  motivational_speech: {
    key: 'motivational_speech',
    label: 'Motivational Speech',
    category: 'motivational_and_inspirational',
    basePreset: 'motivational',
    visualStyle: 'realistic',
    motion: 'ascend_push'
  },
  success_mindset: {
    key: 'success_mindset',
    label: 'Success Mindset',
    category: 'motivational_and_inspirational',
    basePreset: 'finance_business',
    visualStyle: 'realistic',
    motion: 'ascend_push'
  },
  life_lessons: {
    key: 'life_lessons',
    label: 'Life Lessons',
    category: 'motivational_and_inspirational',
    basePreset: 'biographies',
    visualStyle: 'realistic',
    motion: 'documentary_glide'
  },
  inspirational_journey: {
    key: 'inspirational_journey',
    label: 'Inspirational Journey',
    category: 'motivational_and_inspirational',
    basePreset: 'motivational',
    visualStyle: 'realistic',
    motion: 'epic_sweep'
  },
  futuristic_technology: {
    key: 'futuristic_technology',
    label: 'Futuristic Technology',
    category: 'technology_and_futuristic',
    basePreset: 'tech_futuristic',
    visualStyle: 'minimalist_flat',
    motion: 'tech_scan'
  },
  cyberpunk: {
    key: 'cyberpunk',
    label: 'Cyberpunk',
    category: 'technology_and_futuristic',
    basePreset: 'tech_futuristic',
    visualStyle: 'cartoon_2d',
    motion: 'cyber_pan'
  },
  ai_and_innovation: {
    key: 'ai_and_innovation',
    label: 'AI & Innovation',
    category: 'technology_and_futuristic',
    basePreset: 'tech_futuristic',
    visualStyle: 'minimalist_flat',
    motion: 'tech_scan'
  },
  sci_fi_documentary: {
    key: 'sci_fi_documentary',
    label: 'Sci-Fi Documentary',
    category: 'technology_and_futuristic',
    basePreset: 'travel_nature',
    visualStyle: 'realistic',
    motion: 'scifi_drift'
  },
  digital_world: {
    key: 'digital_world',
    label: 'Digital World',
    category: 'technology_and_futuristic',
    basePreset: 'tech_futuristic',
    visualStyle: 'minimalist_flat',
    motion: '3d_orbit'
  },
  travel_cinematic: {
    key: 'travel_cinematic',
    label: 'Travel Cinematic',
    category: 'travel_and_nature',
    basePreset: 'cinematic',
    visualStyle: 'realistic',
    motion: 'aerial_glide'
  },
  nature_documentary: {
    key: 'nature_documentary',
    label: 'Nature Documentary',
    category: 'travel_and_nature',
    basePreset: 'travel_nature',
    visualStyle: 'realistic',
    motion: 'nature_pan'
  },
  adventure: {
    key: 'adventure',
    label: 'Adventure',
    category: 'travel_and_nature',
    basePreset: 'cinematic',
    visualStyle: 'realistic',
    motion: 'adventure_drift'
  },
  city_exploration: {
    key: 'city_exploration',
    label: 'City Exploration',
    category: 'travel_and_nature',
    basePreset: 'travel_nature',
    visualStyle: 'realistic',
    motion: 'city_pan'
  },
  wildlife_documentary: {
    key: 'wildlife_documentary',
    label: 'Wildlife Documentary',
    category: 'travel_and_nature',
    basePreset: 'travel_nature',
    visualStyle: 'realistic',
    motion: 'wildlife_stalk'
  },
  corporate_presentation: {
    key: 'corporate_presentation',
    label: 'Corporate Presentation',
    category: 'corporate_and_business',
    basePreset: 'corporate_pro',
    visualStyle: 'minimalist_flat',
    motion: 'corporate_steady'
  },
  business_overview: {
    key: 'business_overview',
    label: 'Business Overview',
    category: 'corporate_and_business',
    basePreset: 'finance_business',
    visualStyle: 'minimalist_flat',
    motion: 'corporate_steady'
  },
  startup_pitch: {
    key: 'startup_pitch',
    label: 'Startup Pitch',
    category: 'corporate_and_business',
    basePreset: 'finance_business',
    visualStyle: 'minimalist_flat',
    motion: 'pitch_push'
  },
  professional_training: {
    key: 'professional_training',
    label: 'Professional Training',
    category: 'corporate_and_business',
    basePreset: 'educational',
    visualStyle: 'minimalist_flat',
    motion: 'explainer_pull'
  },
  company_profile: {
    key: 'company_profile',
    label: 'Company Profile',
    category: 'corporate_and_business',
    basePreset: 'corporate_pro',
    visualStyle: 'realistic',
    motion: 'brand_glide'
  },
  // --- Nuevas variantes para presets agregados ---
  dark_mystery: {
    key: 'dark_mystery',
    label: 'Dark Mystery',
    category: 'storytelling_and_narrative',
    basePreset: 'horror_mystery',
    visualStyle: 'cinematic_film',
    motion: 'noir_drift'
  },
  true_crime_story: {
    key: 'true_crime_story',
    label: 'True Crime Story',
    category: 'storytelling_and_narrative',
    basePreset: 'horror_mystery',
    visualStyle: 'realistic',
    motion: 'documentary_glide'
  },
  comedy_sketch: {
    key: 'comedy_sketch',
    label: 'Comedy Sketch',
    category: 'animation_and_entertainment',
    basePreset: 'humor_comedy',
    visualStyle: 'cartoon_2d',
    motion: 'comedy_pop'
  },
  witty_take: {
    key: 'witty_take',
    label: 'Witty Take',
    category: 'social_and_viral',
    basePreset: 'humor_comedy',
    visualStyle: '3d_stylized',
    motion: 'viral_snap'
  },
  life_biography: {
    key: 'life_biography',
    label: 'Life Biography',
    category: 'storytelling_and_narrative',
    basePreset: 'biographies',
    visualStyle: 'retro_vintage',
    motion: 'history_pan'
  },
  historical_portrait: {
    key: 'historical_portrait',
    label: 'Historical Portrait',
    category: 'travel_and_nature',
    basePreset: 'biographies',
    visualStyle: 'editorial_conceptual',
    motion: 'documentary_glide'
  },
  personal_finance_guide: {
    key: 'personal_finance_guide',
    label: 'Personal Finance Guide',
    category: 'corporate_and_business',
    basePreset: 'finance_business',
    visualStyle: 'motion_infographic',
    motion: 'infographic_step'
  },
  market_breakdown: {
    key: 'market_breakdown',
    label: 'Market Breakdown',
    category: 'corporate_and_business',
    basePreset: 'finance_business',
    visualStyle: 'minimalist_flat',
    motion: 'corporate_steady'
  },
  head_to_head_review: {
    key: 'head_to_head_review',
    label: 'Head-to-Head Review',
    category: 'educational_and_explanatory',
    basePreset: 'reviews_comparisons',
    visualStyle: 'minimalist_flat',
    motion: 'explainer_pull'
  },
  hands_on_comparison: {
    key: 'hands_on_comparison',
    label: 'Hands-On Comparison',
    category: 'corporate_and_business',
    basePreset: 'reviews_comparisons',
    visualStyle: 'realistic',
    motion: 'brand_glide'
  },
  minimalist_calm: {
    key: 'minimalist_calm',
    label: 'Minimalist Calm',
    category: 'educational_and_explanatory',
    basePreset: 'minimalist',
    visualStyle: 'minimalist_flat',
    motion: 'explainer_pull'
  },
  quiet_reflection: {
    key: 'quiet_reflection',
    label: 'Quiet Reflection',
    category: 'motivational_and_inspirational',
    basePreset: 'minimalist',
    visualStyle: 'editorial_conceptual',
    motion: 'documentary_glide'
  }
};

function resolvePresetVariant(rawVariant) {
  return null;
}

const CUSTOM_HOOK_MAX_LENGTH_BY_PLAN = {
  free_trial: 0,
  pay_per_video: 150,
  pro: 220,
  unlimited: 220
};

const DEFAULT_RENDER_FPS = 30;

const NARRATION_DEFAULTS = {
  defaultContentPurpose: 'general_narration',
  openingMaxSeconds: 4,
  defaultTone: 'engaging',
  defaultFps: DEFAULT_RENDER_FPS,
  watermark: {
    text: 'Power by Cempa.ai',
    position: 'top_right'
  }
};

const ALL_PRESET_CATEGORY_KEYS = Object.keys(PRESET_CATEGORIES);
const ALL_PRESET_VARIANT_KEYS = Object.keys(PRESET_VARIANTS);

const DEFAULT_VARIANT_BY_CATEGORY = {
  cinematographic: 'cinematic_documentary',
  educational_and_explanatory: 'educational_explainer',
  storytelling_and_narrative: 'epic_story',
  animation_and_entertainment: 'anime_cinematic',
  social_and_viral: 'tiktok_viral',
  motivational_and_inspirational: 'motivational_speech',
  technology_and_futuristic: 'futuristic_technology',
  travel_and_nature: 'nature_documentary',
  corporate_and_business: 'corporate_presentation'
};

const PLAN_PRESET_POLICIES = {
  free_trial: {
    planKey: 'free_trial',
    allowAllCategories: false,
    allowAllVariants: false,
    allowedCategories: [
      'educational_and_explanatory',
      'travel_and_nature',
      'corporate_and_business'
    ],
   allowedVariants: [],
    defaultCategory: 'educational_and_explanatory',
    defaultVariantByCategory: [],
  },
  pay_per_video: {
    planKey: 'pay_per_video',
    allowAllCategories: true,
    allowAllVariants: false,
    allowedCategories: ALL_PRESET_CATEGORY_KEYS,
    allowedVariants: [],
    defaultCategory: 'educational_and_explanatory',
    defaultVariantByCategory: []
  },
  pro: {
    planKey: 'pro',
    allowAllCategories: true,
    allowAllVariants: false,
    allowedCategories: ALL_PRESET_CATEGORY_KEYS,
    allowedVariants: [],
    defaultCategory: 'educational_and_explanatory',
    defaultVariantByCategory: []
  },
  unlimited: {
    planKey: 'unlimited',
    allowAllCategories: true,
    allowAllVariants: false,
    allowedCategories: ALL_PRESET_CATEGORY_KEYS,
    allowedVariants: [],
    defaultCategory: 'educational_and_explanatory',
    defaultVariantByCategory: []
  }
};

// Visual styles decoupled from narrative presets (for image generation and rendering)
const VISUAL_STYLES = {
  realistic: {
    key: 'realistic',
    label: 'Realistic',
    allowTextInImage: false,
    promptAnchor:
      'Photorealistic cinematic live-action photography, natural textures, authentic lighting, crisp depth of field',
    styleAnchor:
      'Natural photographic composition, realistic lighting, authentic textures, clear focal subject',
    lightingAndTexture:
      'natural lighting, authentic surface textures, lifelike shadows and detail',
    negativeStyleGuard:
      'flat vector, stick figure, low-poly wireframe, ms paint, cartoon illustration, anime'
  },
  cinematic_film: {
    key: 'cinematic_film',
    label: 'Cinematic Film',
    allowTextInImage: false,
    promptAnchor:
      'Feature film cinematography, rich color grading, subtle lens flare, atmospheric lighting, shallow depth of field',
    styleAnchor:
      'Cinematic widescreen framing, dramatic film lighting, rich shadows and highlights, atmospheric depth',
    lightingAndTexture:
      'rich cinema color grading, subtle halation, atmospheric depth',
    negativeStyleGuard:
      'flat vector, ms paint, cheap webcam look, harsh flat flash, low-poly wireframe'
  },
  '3d_animation': {
    key: '3d_animation',
    label: '3D Animation',
    allowTextInImage: false,
    promptAnchor:
      'Stylized 3D animated studio feature look, expressive stylized proportions, smooth matte and semi-matte surfaces, soft subsurface scattering, warm studio lighting, clean 3D character design, non-photorealistic animation',
    styleAnchor:
      'Stylized 3D animated studio scene, smooth sculpted surfaces, soft global illumination, expressive proportions',
    lightingAndTexture:
      'Soft key and fill lights, clean subsurface skin and fabric shading, crisp depth of field, stylized studio rendering',
    negativeStyleGuard:
      'photorealistic live-action photo, raw camera grain, flat 2d vector, ms paint, gritty noir'
  },
  '3d_cinematic': {
    key: '3d_cinematic',
    label: 'Animación 3D Cinematográfica (CGI)',
    allowTextInImage: false,
    promptAnchor:
      'High-end cinematic 3D CGI animation look, rich volumetric lighting, realistic materials, dramatic film depth',
    styleAnchor:
      'Cinematic 3D CGI scene, volumetric lighting, detailed 3D environments and characters',
    lightingAndTexture:
      'cinematic lighting, ray-traced reflections, detailed 3D environments and characters',
    negativeStyleGuard:
      'photorealistic live-action photo, flat 2d vector, ms paint, rough low-poly sketch'
  },
  '3d_stylized': {
    key: '3d_stylized',
    label: 'Animación 3D Estilizada',
    allowTextInImage: false,
    promptAnchor:
      'Stylized 3D animated look, expressive proportions, vibrant studio lighting, charming character and world design',
    styleAnchor:
      'Stylized 3D character and world design, soft studio lighting, smooth sculpted depth',
    lightingAndTexture:
      'soft colorful studio lighting, smooth stylized surfaces, expressive depth',
    negativeStyleGuard:
      'photorealistic live-action photo, flat 2d vector, ms paint, raw webcam look'
  },
  '3d_render': {
    key: '3d_render',
    label: '3D Render',
    allowTextInImage: false,
    promptAnchor:
      'High-detail 3D CGI render, subsurface scattering, studio and volumetric lighting, clean stylized depth',
    styleAnchor:
      'Crisp 3D CGI render, physically based shading, volumetric light rays, clean spatial depth',
    lightingAndTexture:
      'physically based shading, volumetric light rays, crisp spatial depth',
    negativeStyleGuard:
      'flat vector, hand-drawn sketch, ms paint, low-resolution jpeg artifacts'
  },
  anime: {
    key: 'anime',
    label: 'Anime',
    allowTextInImage: false,
    promptAnchor:
      'High-craft Japanese anime illustration style, expressive lighting, clean linework, rich atmospheric backgrounds',
    styleAnchor:
      'Japanese anime cel and background art, clean crisp linework, expressive atmospheric lighting',
    lightingAndTexture:
      '2D cel shading with clean shadow edges, hand-painted anime sky and environment backgrounds, atmospheric rim light',
    negativeStyleGuard:
      'photorealistic live-action photo, 3d cgi render, western comic halftone, ms paint'
  },
  manga: {
    key: 'manga',
    label: 'Manga',
    allowTextInImage: false,
    promptAnchor:
      'Japanese manga illustration style, crisp monochrome black-and-white ink work, screentone shading, dramatic expressions',
    styleAnchor:
      'Monochrome Japanese manga ink art, screentone shading, dramatic graphic framing',
    lightingAndTexture:
      'high-contrast ink and screentone textures, dynamic graphic shading',
    negativeStyleGuard:
      'photorealistic live-action photo, full color neon, 3d cgi render, ms paint'
  },
  comic: {
    key: 'comic',
    label: 'Comic',
    allowTextInImage: false,
    promptAnchor:
      'Graphic novel comic art style, bold ink outlines, halftone shading, dramatic panel composition',
    styleAnchor:
      'Graphic novel ink illustration, bold contours, halftone dot shading, high-contrast panel framing',
    lightingAndTexture:
      'bold comic ink contours, halftone shading, high-contrast graphic tones',
    negativeStyleGuard:
      'photorealistic photo, soft blur, 3d render, pastel watercolor'
  },
  comic_book: {
    key: 'comic_book',
    label: 'Comic Book (Cómic occidental)',
    allowTextInImage: false,
    promptAnchor:
      'Western comic book art style, bold ink outlines, rich saturated colors, dramatic graphic shadows',
    styleAnchor:
      'Western comic book illustration, bold ink contours, saturated colors, dramatic graphic framing',
    lightingAndTexture:
      'strong comic ink contours, bold color blocking, dramatic shadow contrast',
    negativeStyleGuard:
      'photorealistic photo, soft blur, 3d render, pastel watercolor'
  },
  cartoon_2d: {
    key: 'cartoon_2d',
    label: '2D Cartoon',
    allowTextInImage: false,
    promptAnchor:
      'Expressive 2D cartoon illustration, clean ink outlines, vibrant cel shading, clear character silhouette',
    styleAnchor:
      'Clean 2D cartoon artwork, bold clear silhouettes, vibrant cel-shaded colors, readable staging',
    lightingAndTexture:
      'bright clear colors, clean 2D shapes, expressive character poses',
    negativeStyleGuard:
      'photorealistic, raw photograph, hyperrealistic textures, heavy 3d raytracing, wireframe'
  },
  minimalist_flat: {
    key: 'minimalist_flat',
    label: 'Minimalist Editorial',
    allowTextInImage: false,
    promptAnchor:
      'Clean minimalist visual composition, uncluttered framing, refined studio lighting, crisp geometric balance',
    styleAnchor:
      '2D minimalist flat vector editorial illustration, clean geometric shapes, flat solid color fills, crisp edges, uncluttered composition',
    lightingAndTexture:
      'flat crisp vector shapes, clean color harmony, minimal visual noise',
    negativeStyleGuard:
      'photorealistic, photograph, photography, 3d render, realistic lighting, skin pores, lens bokeh, camera grain, cinematic film still'
  },
  flat_vector: {
    key: 'flat_vector',
    label: 'Flat Design / Ilustración Vectorial',
    allowTextInImage: false,
    promptAnchor:
      'Clean flat vector illustration style, geometric shapes, solid cohesive colors, uncluttered modern layout',
    styleAnchor:
      'Flat vector editorial illustration, geometric forms, cohesive solid colors, clean composition',
    lightingAndTexture:
      'flat crisp vector shapes, clean color harmony, minimal visual noise',
    negativeStyleGuard:
      'photorealistic, photograph, 3d render, heavy shading, camera grain'
  },
  motion_infographic: {
    key: 'motion_infographic',
    label: 'Motion Graphics / Infografías',
    allowTextInImage: true,
    promptAnchor:
      'Modern infographic and motion-graphics visual design, clean data diagrams, icons, structured visual hierarchy',
    styleAnchor:
      'Clean infographic visual layout, structured icons and diagrams, clear hierarchy',
    lightingAndTexture:
      'crisp UI/infographic visual clarity, structured charts and iconography, clean contrast',
    negativeStyleGuard:
      'photorealistic live-action photo, cluttered messy background, low-res sketch'
  },
  isometric_3d: {
    key: 'isometric_3d',
    label: 'Isométrico 3D',
    allowTextInImage: false,
    promptAnchor:
      'Isometric 3D perspective scene, detailed miniature architectural and process layout, clean elevated viewpoint',
    styleAnchor:
      'Isometric 3D perspective composition, miniature architectural clarity, clean spatial depth',
    lightingAndTexture:
      'even studio and soft directional light, crisp isometric geometry, structured depth',
    negativeStyleGuard:
      'flat vector, first-person live-action photo, ms paint'
  },
  editorial_conceptual: {
    key: 'editorial_conceptual',
    label: 'Ilustración Editorial / Conceptual',
    allowTextInImage: false,
    promptAnchor:
      'Conceptual editorial illustration, symbolic visual metaphors, thoughtful composition, artistic depth',
    styleAnchor:
      'Conceptual editorial artwork, symbolic visual framing, refined art direction',
    lightingAndTexture:
      'evocative mood lighting, conceptual symbolism, refined editorial art direction',
    negativeStyleGuard:
      'mundane stock photo, cluttered clipart, low-effort sketch, flat ms paint'
  },
  watercolor_painting: {
    key: 'watercolor_painting',
    label: 'Pintura / Acuarela',
    allowTextInImage: false,
    promptAnchor:
      'Traditional watercolor and fine-art painting style, visible brushstrokes, organic pigment washes, tactile paper texture',
    styleAnchor:
      'Traditional watercolor painting, soft pigment washes, expressive brushwork, paper grain',
    lightingAndTexture:
      'soft watercolor bleeds, visible brushwork, warm artistic pigment blending',
    negativeStyleGuard:
      'photorealistic live-action photo, 3d cgi render, flat vector, neon digital'
  },
  retro_vintage: {
    key: 'retro_vintage',
    label: 'Retro Vintage',
    allowTextInImage: false,
    promptAnchor:
      'Vintage analog film aesthetic, warm faded retro tones, soft film grain, nostalgic lighting and classic editorial framing',
    styleAnchor:
      'Analog vintage film look, warm faded color palette, subtle grain, classic editorial composition',
    lightingAndTexture:
      'warm faded analog film stock, gentle halation, subtle grain, nostalgic editorial texture',
    negativeStyleGuard:
      'modern photography, photorealistic live-action photo, crisp modern digital camera, neon cyberpunk, 3d cgi render, modern sterile digital look, flat vector'
  },
  surreal_editorial: {
    key: 'surreal_editorial',
    label: 'Surreal Editorial',
    allowTextInImage: false,
    promptAnchor:
      'Surrealist editorial art direction, imaginative composition, dramatic contrast, dreamlike atmosphere',
    styleAnchor:
      'Surrealist editorial visual composition, imaginative juxtaposition, dramatic chiaroscuro lighting, dreamlike mood',
    lightingAndTexture:
      'dramatic chiaroscuro lighting, dreamlike mood, artistic contrast',
    negativeStyleGuard:
      'mundane stock photo, cluttered clipart, low-effort sketch, flat ms paint'
  }
};

// --- UNIFIED DEFAULTS, DIMENSIONS & ALIASES (SINGLE SOURCE OF TRUTH) ---

const ALL_MEDIA_MODES = [
  'static_only',
  'motion_image',
  'mixed',
  'video_clip',
  'short_video_clips'
];

const MEDIA_MODE_ALIASES = {
  static: 'static_only',
  static_only: 'static_only',
  motion: 'motion_image',
  motion_only: 'motion_image',
  motion_image: 'motion_image',
  motion_images_only: 'motion_image',
  hybrid: 'mixed',
  hybrid_motion: 'mixed',
  hybrid_stills_motion: 'mixed',
  hybrid_stills_clips: 'mixed',
  hybrid_full_mix: 'mixed',
  mixed: 'mixed',
  clip: 'short_video_clips',
  clips: 'short_video_clips',
  video_clip: 'short_video_clips',
  video_clips_only: 'short_video_clips',
  short_video_clips: 'short_video_clips'
};

const RESOLUTION_DIMENSIONS = {
  '9:16': {
    '720p': { width: 720, height: 1280 },
    '1080p': { width: 1080, height: 1920 }
  },
  '1:1': {
    '720p': { width: 720, height: 720 },
    '1080p': { width: 1080, height: 1080 }
  },
  '16:9': {
    '720p': { width: 1280, height: 720 },
    '1080p': { width: 1920, height: 1080 }
  }
};

const RENDER_DEFAULTS = {
  defaultAspectRatio: '9:16',
  defaultResolution: '720p',
  defaultFps: DEFAULT_RENDER_FPS,
  defaultVisualStyle: 'minimalist_flat',
  defaultMediaMode: 'static_only'
};

const FORMAT_DEFAULTS = {
  defaultAspectRatio: '9:16',
  defaultResolution: '720p'
};

const VISUAL_FORMAT_DEFAULTS = {
  defaultVisualStyle: 'minimalist_flat',
  defaultMediaMode: 'static_only',
  defaultSceneRole: 'body',
  staticMediaType: 'static_image',
  motionMediaType: 'motion_image',
  videoClipMediaType: 'video_clip'
};

const VISUAL_DEFAULTS = {
  presetsAllowingImageText: ['viral_social', 'humor_comedy', 'reviews_comparisons'],
  fullBleedGuard:
    'full-bleed edge-to-edge artwork filling 100% of the canvas with zero white bars, zero letterbox margins, zero blank strips, and zero borders',
  defaultAvoidArtifacts: [
    'white bottom bar',
    'white strip',
    'white margin',
    'letterbox',
    'pillarbox',
    'frame border',
    'blank footer'
  ],
  defaultMotionConcurrency: 2,
  defaultVideoClipConcurrency: 2,
  imageTimeoutMs: 30000,
  imageMaxRetries: 3,
  imageRetryDelayMs: 1500,
  motionMaxRetries: 1
};

const VIDEO_CLIP_DEFAULTS = {
  defaultDurationSeconds: 6,
  minDurationSeconds: 4,
  maxDurationSeconds: 10,
  defaultFps: 30,
  defaultConcurrency: 2,
  maxRetries: 2,
  baseDelayMs: 1500,
  timeoutMs: 60000,
  includeNativeAudio: false,
  estimatedCostPer1MOutputTokensUsd: 5,
  silentSuffix:
    'Silent visual motion clip only, no audio, no sound effects, no dialogue, no music.',
  strictSilentDirective:
    'Strictly silent visual output with no audio track, no sound effects, no background music, no spoken voice, and no text overlays'
};

const MOTION_DEFAULTS = {
  defaultAspectRatio: '9:16',
  defaultDurationSeconds: 5,
  defaultFps: 30,
  defaultConcurrency: 2,
  minConcurrency: 1,
  maxConcurrency: 4,
  defaultMaxRetries: 1,
  retryDelayMs: 2000,
  includeNativeAudio: false,
  pricingPer1M: {
    inputTextImage: 0.3,
    outputTextThought: 2.5,
    outputVideo: 5.0
  }
};

const USAGE_COST_DEFAULTS = {
  currency: 'USD',
  minRate: 0,
  maxRate: 100,
  maxTotalCost: 1000000,
  defaultClipDurationSeconds: 5,
  costDecimals: 6,
  rates: {
    llmPer1kTokens: 0.002,
    ttsPer1kChars: 0.015,
    imagePerUnit: 0.02,
    videoClipPerSecond: 0.08,
    renderPerSecond: 0.001,
    musicMixPerJob: 0.002,
    sfxPerCue: 0.0015
  }
};

const SHARED_HELPER_DEFAULTS = {
  defaultDecimals: 2,
  maxDecimals: 6,
  defaultKeyFallback: 'default',
  defaultPlanKey: 'free_trial',
  defaultOperationLabel: 'external_call',
  retry: {
    maxRetries: 3,
    baseDelayMs: 800,
    timeoutMs: 30000,
    backoffMultiplier: 2
  }
};

const RETRY_DEFAULTS = SHARED_HELPER_DEFAULTS.retry;
const SCENE_AUDIO_RETRY = { attempts: 3, delayMs: 1500, timeoutMs: RETRY_DEFAULTS.timeoutMs };

const TEXT_SANITIZATION_RULES = [
  { pattern: /\s+/g, replacement: ' ' },
  { pattern: /\b(\d+)\s*min\b/gi, replacement: '$1 minutes' },
  { pattern: /\b(\d+)\s*mins\b/gi, replacement: '$1 minutes' },
  { pattern: /\b(\d+)\s*hrs?\b/gi, replacement: '$1 hours' },
  { pattern: /&/g, replacement: ' and ' },
  { pattern: /%/g, replacement: ' percent' },
  { pattern: /\$(\d+)/g, replacement: '$1 dollars' }
];

const VISUAL_STYLE_ALIASES = {
  photorealistic: 'realistic',
  '3d_render': '3d_cinematic',
  cgi_3d: '3d_cinematic',
  stylized_3d: '3d_stylized',
  western_comic: 'comic_book',
  comic: 'comic_book',
  vector_flat: 'flat_vector',
  infographics: 'motion_infographic',
  motion_graphics: 'motion_infographic',
  isometric: 'isometric_3d',
  editorial: 'editorial_conceptual',
  watercolor: 'watercolor_painting',
  painting: 'watercolor_painting',
  vintage: 'retro_vintage',
  retro: 'retro_vintage'
};

const AUDIO_MIX_DEFAULTS = {
  fadeInSeconds: 1.0,
  fadeOutSeconds: 2.0,
  duckingEnabled: true,
  duckedVolumeRatio: 0.42,
  voiceNormalizationLufs: -14,
  baseMusicVolume: 0.18
};

const SFX_DEFAULTS = {
  enabled: false,
  maxCuesPerVideo: 0,
  allowedCategories: [
    'whoosh',
    'impact',
    'ambient',
    'ui_click',
    'riser',
    'foley_subtle'
  ],
  allowedTimings: ['on_enter', 'mid_scene', 'on_beat'],
  preferredCategories: ['whoosh', 'ambient', 'impact'],
  defaultGain: 0.18,
  minGain: 0.08,
  maxGain: 0.28,
  enabledMediaModes: [
    'motion_image',
    'mixed',
    'video_clip',
    'short_video_clips'
  ],
  disabledPresets: ['minimalist'],
  categoriesByPreset: {
    default: ['whoosh', 'ambient'],
    cinematic: ['whoosh', 'impact', 'riser', 'ambient'],
    educational: ['ui_click', 'whoosh'],
    storytelling: ['ambient', 'riser', 'impact', 'foley_subtle'],
    animated_entertainment: ['whoosh', 'impact', 'foley_subtle'],
    viral_social: ['whoosh', 'impact', 'ui_click', 'riser'],
    motivational: ['riser', 'impact', 'whoosh'],
    tech_futuristic: ['ui_click', 'whoosh', 'riser', 'ambient'],
    travel_nature: ['ambient', 'foley_subtle', 'whoosh'],
    corporate_pro: ['ui_click', 'whoosh'],
    horror_mystery: ['ambient', 'riser', 'impact', 'foley_subtle'],
    humor_comedy: ['whoosh', 'ui_click', 'impact'],
    biographies: ['ambient', 'foley_subtle'],
    finance_business: ['ui_click', 'whoosh'],
    reviews_comparisons: ['ui_click', 'whoosh']
  },
  priorityRule: 'voice_first_sfx_accent_music_ducked'
};

const VOICE_AND_SCRIPT_DEFAULTS = {
  defaultLanguage: 'es',
  spanishPrefix: 'es',
  defaultPlanKey: 'free_trial',
  defaultPresetKey: 'default',
  defaultMediaModeKey: 'static_only',
  defaultMode: 'idea',
  scriptMode: 'script',
  defaultDurationSeconds: 30,
  defaultWordsPerMinuteTarget: 145,
  defaultEndingBufferSeconds: 1.5,
  defaultMaxSfxCues: 2,
  defaultSceneSplitRatios: {
    hook: 0.2,
    body: 0.65,
    cta: 0.15
  },
  keepCleanVoiceoverText: true,
  fallbackVoicesByLang: {
    es: 'es_voice_1',
    en: 'en_voice_1'
  },
  voiceSettingsFallback: {
    speed: { min: 0.5, max: 2.0, defaultValue: 1.0 },
    stability: { min: 0, max: 1, defaultValue: 0.5 },
    style: { min: 0, max: 1, defaultValue: 0 },
    similarity_boost: { min: 0, max: 1, defaultValue: 0.75 },
    endingBufferSeconds: { min: 0, max: 10, defaultValue: 1.5 },
    useSpeakerBoost: true
  },
  audioMix: { ...AUDIO_MIX_DEFAULTS },
  sfx: { ...SFX_DEFAULTS }
};

const SUBTITLE_DEFAULTS = {
  defaultPreset: 'default',
  verticalAspectRatio: '9:16',
  defaultAspectRatio: '9:16',
  defaultResolution: '720p',
  defaultPlan: 'free_trial',
  defaultBottomRatioVertical: 0.84,
  defaultBottomRatioHorizontal: 0.88,
  defaultMaxLineWidthRatio: 0.84,
  sync: {
    enabledByDefault: true,
    stripVoiceTags: true,
    maxCharsPerLineByRatio: {
      '9:16': 26,
      '1:1': 32,
      '16:9': 44
    },
    maxLinesPerCue: 2,
    maxWordsPerCueByPreset: {
      default: 7,
      viral_social: 4,
      humor_comedy: 4,
      animated_entertainment: 5,
      educational: 6,
      travel_nature: 6,
      cinematic: 6,
      storytelling: 6,
      horror_mystery: 6,
      biographies: 6,
      finance_business: 6,
      reviews_comparisons: 6
    },
    minCueDurationSec: 0.45,
    maxCueDurationSec: 4.2,
    gapMergeThresholdSec: 0.12,
    defaultMaxCharsPerLine: 32
  }
};

const JOB_SETTINGS_DEFAULTS = {
  defaultPlanKey: 'free_trial',
  defaultContentPurpose: 'general_narration',
  openingMaxSeconds: 4,
  defaultTone: 'engaging',
  defaultFps: DEFAULT_RENDER_FPS,
  defaultMode: 'idea',
  defaultLanguage: 'es',
  defaultPresetKey: 'default',
  defaultVisualStyle: 'minimalist_flat',
  defaultMediaMode: 'static_only',
  defaultAspectRatio: '9:16',
  defaultResolution: '720p',
  defaultQualityTier: 'standard',
  defaultMaxHookLength: 150,
  defaultMaxMotionImages: 0,
  watermarkRequiredDefault: true,
  watermark: {
    text: 'Power by Cempa.ai',
    position: 'top_right'
  },
  hookMaxLengthByPlan: { ...CUSTOM_HOOK_MAX_LENGTH_BY_PLAN },
  outroMaxLengthByPlan: { ...CUSTOM_HOOK_MAX_LENGTH_BY_PLAN },
  fallbackPlanPresetPolicy: {
    allowAllCategories: false,
    allowAllVariants: false,
    allowedCategories: [
      'educational_and_explanatory',
      'travel_and_nature',
      'corporate_and_business'
    ],
    allowedVariants: [],
    defaultCategory: 'educational_and_explanatory',
    defaultVariantByCategory: [],
  }
};

const PIPELINE_DEFAULTS = {
  defaultPlanKey: 'free_trial',
  defaultProduct: 'studio_lite',
  defaultPreset: 'default',
  defaultAspectRatio: '9:16',
  defaultResolution: '720p',
  defaultVisualStyle: 'minimalist_flat',
  fallbackVisualStyle: 'realistic',
  defaultMediaMode: 'static_only',
  fallbackMediaMode: 'static_only',
  defaultDurationSeconds: 30,
  defaultMaxDurationSeconds: 30,
  defaultSceneRange: '4 to 5',
  defaultMaxMotionImagesPerVideo: 0,
  allowedAspectRatios: ['16:9', '9:16', '1:1'],
  allowedResolutions: ['720p', '1080p'],
  allowedMediaModes: [...ALL_MEDIA_MODES],
  allowedSceneRoles: ['hook', 'body', 'cta'],
  endingBuffer: {
    min: 0,
    max: 10,
    fallback: 2,
    decimals: 2
  },
  defaultLanguage: 'es',
  defaultPacing: 'balanced',
  defaultTone: 'engaging',
  sfxDirective: { ...SFX_DEFAULTS }
};

const POLICY_VALIDATION_DEFAULTS = {
  defaultPlanKey: 'free_trial',
  defaultDurationSeconds: 30,
  defaultAspectRatio: '9:16',
  defaultResolution: '720p',
  defaultMediaMode: 'static_only',
  defaultMaxMotionImagesPerVideo: 0,
  customScriptMode: 'custom_script',
  fallbackAllowedMode: 'idea',
  allowedCustomNarrationModes: ['custom'],
  allowedCustomNarrationSources: ['user_provided'],
  allowedCustomNarrationSummary: 'system_generated or none',
  hookMaxLengthByPlan: { ...CUSTOM_HOOK_MAX_LENGTH_BY_PLAN },
  outroMaxLengthByPlan: { ...CUSTOM_HOOK_MAX_LENGTH_BY_PLAN }
};

const LLM_DEFAULTS = {
  defaultPlanKey: 'free_trial',
  defaultLanguage: 'es',
  defaultTone: 'engaging',
  defaultPacing: 'balanced',
  defaultPresetKey: 'default',
  defaultMediaMode: 'static_only',
  defaultAspectRatio: '9:16',
  defaultTitle: 'Studio Lite Video',
  defaultDialogueTitle: 'Dialogue',
  provider: 'google-gemini'
};

// Optional fine-tuning overrides per voice when a specific voice needs adjustment for a preset
const VOICE_PRESET_OVERRIDES = {
  // --- SPANISH (es) ---
  es_voice_1: {
    minimalist: { speed: 0.95, stability: 0.56, style: 0.14 },
    finance_business: { speed: 0.97, stability: 0.56, style: 0.16 }
  },
  es_voice_2: {
    storytelling: { stability: 0.42, style: 0.34 },
    humor_comedy: { speed: 1.04, stability: 0.45, style: 0.32 }
  },
  es_voice_3: {
    storytelling: { stability: 0.40, style: 0.38 },
    horror_mystery: { speed: 0.93, stability: 0.40, style: 0.38 },
    viral_social: { speed: 1.03, stability: 0.46, style: 0.30 }
  },
  es_voice_4: {
    viral_social: { speed: 1.01, stability: 0.48, style: 0.26 },
    animated_entertainment: { speed: 1.00, stability: 0.48, style: 0.25 },
    biographies: { speed: 0.96, stability: 0.52, style: 0.24 }
  },
  es_voice_5: {
    viral_social: { speed: 1.02, stability: 0.47, style: 0.28 },
    animated_entertainment: { speed: 1.01, stability: 0.47, style: 0.26 },
    reviews_comparisons: { speed: 0.99, stability: 0.54, style: 0.18 }
  },
  es_voice_6: {
    viral_social: { speed: 1.00, stability: 0.49, style: 0.25 },
    animated_entertainment: { speed: 1.00, stability: 0.48, style: 0.24 },
    biographies: { speed: 0.95, stability: 0.53, style: 0.22 }
  },
  es_voice_7: {
    storytelling: { stability: 0.44, style: 0.3 },
    biographies: { speed: 0.96, stability: 0.52, style: 0.24 }
  },
  es_voice_8: {
    educational: { speed: 0.97, stability: 0.56, style: 0.16 },
    finance_business: { speed: 0.98, stability: 0.55, style: 0.16 }
  },

  // --- ENGLISH (en) ---
  en_voice_1: {
    minimalist: { speed: 0.95, stability: 0.56, style: 0.14 },
    finance_business: { speed: 0.97, stability: 0.56, style: 0.16 }
  },
  en_voice_2: {
    storytelling: { stability: 0.42, style: 0.34 },
    humor_comedy: { speed: 1.04, stability: 0.45, style: 0.32 }
  },
  en_voice_3: {
    storytelling: { stability: 0.40, style: 0.38 },
    horror_mystery: { speed: 0.93, stability: 0.40, style: 0.38 },
    viral_social: { speed: 1.03, stability: 0.46, style: 0.30 }
  },
  en_voice_4: {
    viral_social: { speed: 1.01, stability: 0.48, style: 0.26 },
    animated_entertainment: { speed: 1.00, stability: 0.48, style: 0.25 },
    biographies: { speed: 0.96, stability: 0.52, style: 0.24 }
  },
  en_voice_5: {
    viral_social: { speed: 1.02, stability: 0.47, style: 0.28 },
    animated_entertainment: { speed: 1.01, stability: 0.47, style: 0.26 },
    reviews_comparisons: { speed: 0.99, stability: 0.54, style: 0.18 }
  },
  en_voice_6: {
    viral_social: { speed: 1.00, stability: 0.49, style: 0.25 },
    animated_entertainment: { speed: 1.00, stability: 0.48, style: 0.24 },
    biographies: { speed: 0.95, stability: 0.53, style: 0.22 }
  },
  en_voice_7: {
    storytelling: { stability: 0.44, style: 0.3 },
    biographies: { speed: 0.96, stability: 0.52, style: 0.24 }
  },
  en_voice_8: {
    educational: { speed: 0.97, stability: 0.56, style: 0.16 },
    finance_business: { speed: 0.98, stability: 0.55, style: 0.16 }
  },
};

const SAFETY_LIMITS = {
  voiceStability: { min: 0.2, max: 0.9, defaultValue: 0.48 },
  voiceSimilarity: { min: 0.2, max: 1.0, defaultValue: 0.78 },
  voiceStyle: { min: 0.0, max: 0.85, defaultValue: 0.2 },
  voiceSpeed: { min: 0.7, max: 1.2, defaultValue: 0.98 },
  endingBufferSeconds: { min: 1, max: 4, defaultValue: 1.5 }
};

function resolveAiModelId(
  category = 'llm',
  { explicitModelId, preset, userPlan } = {}
) {
  const cfg = AI_MODELS[category] || {};
  if (explicitModelId && String(explicitModelId).trim()) {
    return String(explicitModelId).trim();
  }
  const normalizedPreset = resolvePresetKey(preset);
  if (cfg.byPreset?.[normalizedPreset]) {
    return cfg.byPreset[normalizedPreset];
  }
  if (preset && cfg.byPreset?.[preset]) {
    return cfg.byPreset[preset];
  }
  if (userPlan && cfg.byPlan?.[userPlan]) {
    return cfg.byPlan[userPlan];
  }
  return cfg.defaultModelId || cfg.fallbackModelId || null;
}

function resolveVoiceModelId({ explicitModelId, preset, userPlan } = {}) {
  return (
    resolveAiModelId('tts', { explicitModelId, preset, userPlan }) ||
    VOICE_MODEL_CONFIG.defaultModelId ||
    VOICE_MODEL_CONFIG.fallbackModelId ||
    'eleven_v4'
  );
}

function modelSupportsAudioTags(modelId) {
  const normalized = String(modelId || '')
    .trim()
    .toLowerCase();
  if (!normalized) return false;
  const supported =
    AI_MODELS.tts?.tagSupportedModels ||
    VOICE_MODEL_CONFIG.tagSupportedModels ||
    [];
  return supported.some((m) => m.toLowerCase() === normalized);
}

const GLOBALS = {
  ALL_PRODUCTS,
  PRODUCTS,
  CREDIT_CONFIG,
  PLAN_POLICIES,
  PLAN_PRESET_POLICIES,
  CUSTOM_HOOK_MAX_LENGTH_BY_PLAN,
  NARRATION_DEFAULTS,
  AI_MODELS,
  VOICE_MODEL_CONFIG,
  VOICE_CATALOG,
  STUDIO_LITE_VOICES_BY_LANG,
  VOICE_MAP,
  TONE_ALIASES,
  PRESETS,
  PRESET_CATEGORIES,
  PRESET_VARIANTS,
  PRESET_ALIASES,
  BASE_PRESET_MODIFIERS,
  PRESET_VOICE_SETTINGS,
  PRESET_VOICE_TAGS,
  VISUAL_STYLES,
  VISUAL_STYLE_ALIASES,
  ALL_MEDIA_MODES,
  MEDIA_MODE_ALIASES,
  RESOLUTION_DIMENSIONS,
  RENDER_DEFAULTS,
  FORMAT_DEFAULTS,
  VISUAL_FORMAT_DEFAULTS,
  VISUAL_DEFAULTS,
  VIDEO_CLIP_DEFAULTS,
  MOTION_DEFAULTS,
  USAGE_COST_DEFAULTS,
  SHARED_HELPER_DEFAULTS,
  RETRY_DEFAULTS,
  TEXT_SANITIZATION_RULES,
  MUSIC_DEFAULTS,
  PRESET_DEFAULTS,
  AUDIO_MIX_DEFAULTS,
  SFX_DEFAULTS,
  VOICE_AND_SCRIPT_DEFAULTS,
  SUBTITLE_DEFAULTS,
  JOB_SETTINGS_DEFAULTS,
  PIPELINE_DEFAULTS,
  POLICY_VALIDATION_DEFAULTS,
  LLM_DEFAULTS,
  VOICE_PRESET_OVERRIDES,
  SAFETY_LIMITS,
};

module.exports = {
  SCENE_AUDIO_RETRY,
  AUTH_SESSION,
  GLOBALS,
  ALL_PRODUCTS,
  PRODUCTS,
  CREDIT_CONFIG,
  PLAN_POLICIES,
  AI_MODELS,
  VOICE_MODEL_CONFIG,
  VOICE_CATALOG,
  STUDIO_LITE_VOICES_BY_LANG,
  VOICE_MAP,
  TONE_ALIASES,
  PRESETS,
  PRESET_CATEGORIES,
  PRESET_VARIANTS,
  PRESET_ALIASES,
  BASE_PRESET_MODIFIERS,
  PRESET_VOICE_SETTINGS,
  PRESET_VOICE_TAGS,
  VISUAL_STYLES,
  VISUAL_STYLE_ALIASES,
  ALL_MEDIA_MODES,
  MEDIA_MODE_ALIASES,
  RESOLUTION_DIMENSIONS,
  RENDER_DEFAULTS,
  FORMAT_DEFAULTS,
  VISUAL_FORMAT_DEFAULTS,
  VISUAL_DEFAULTS,
  VIDEO_CLIP_DEFAULTS,
  MOTION_DEFAULTS,
  USAGE_COST_DEFAULTS,
  SHARED_HELPER_DEFAULTS,
  RETRY_DEFAULTS,
  TEXT_SANITIZATION_RULES,
  MUSIC_DEFAULTS,
  PRESET_DEFAULTS,
  AUDIO_MIX_DEFAULTS,
  SFX_DEFAULTS,
  VOICE_AND_SCRIPT_DEFAULTS,
  SUBTITLE_DEFAULTS,
  JOB_SETTINGS_DEFAULTS,
  PIPELINE_DEFAULTS,
  POLICY_VALIDATION_DEFAULTS,
  LLM_DEFAULTS,
  VOICE_PRESET_OVERRIDES,
  SAFETY_LIMITS,
  PLAN_PRESET_POLICIES,
  CUSTOM_HOOK_MAX_LENGTH_BY_PLAN,
  NARRATION_DEFAULTS,
  getStudioLiteVoices,
  resolveAiModelId,
  resolveVoiceModelId,
  modelSupportsAudioTags,
  resolvePresetKey,
};
