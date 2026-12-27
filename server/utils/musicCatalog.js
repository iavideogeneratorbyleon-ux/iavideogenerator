// server/utils/musicCatalog.js
const {
  MUSIC_DEFAULTS,
  MUSIC_CATALOG_DEFAULTS: GLOBAL_MUSIC_CATALOG_DEFAULTS,
  PRESET_SUBTITLE_STYLES,
  SUBTITLE_STYLE_CATALOG,
  PRESET_ALIASES,
  BASE_PRESET_MODIFIERS,
  resolveBasePresetKey
} = require('../config/globals');

// Historial en memoria por `${userId}:${preset}` para rotar sin repetir hasta agotar el pool
const USER_PRESET_MUSIC_HISTORY = new Map();

const MUSIC_CATALOG_DEFAULTS = {
  defaultUserId: MUSIC_DEFAULTS?.defaultUserId || 'anonymous',
  defaultPreset: MUSIC_DEFAULTS?.defaultPreset || 'default',
  tracksPerPreset:
    MUSIC_DEFAULTS?.tracksPerPreset ??
    GLOBAL_MUSIC_CATALOG_DEFAULTS?.tracksPerPreset ??
    10,
  wizardTracksPerPreset: 6,
  defaultVolume:
    MUSIC_DEFAULTS?.defaultVolume ??
    GLOBAL_MUSIC_CATALOG_DEFAULTS?.defaultVolume ??
    0.18,
  trackFilePrefix:
    GLOBAL_MUSIC_CATALOG_DEFAULTS?.trackFilePrefix || 'track_',
  trackFileExtension:
    GLOBAL_MUSIC_CATALOG_DEFAULTS?.trackFileExtension || '.mp3',
  fallbackTrackKey:
    GLOBAL_MUSIC_CATALOG_DEFAULTS?.fallbackTrackKey || 'default_01',
  clientMusicPreviewBasePath: '/audio/music'
};

function buildPresetTracks({
  preset,
  folderName = preset,
  count = MUSIC_CATALOG_DEFAULTS.tracksPerPreset,
  defaultVolume = MUSIC_CATALOG_DEFAULTS.defaultVolume,
  hasAudio = true,
  trackDefs = []
}) {
  const catalogEntries = {};
  const poolKeys = [];

  for (let i = 1; i <= count; i += 1) {
    const num = String(i).padStart(2, '0');
    const key = `${preset}_${num}`;
    const def = trackDefs[i - 1] || {};
    const fileName = def.fileName ||
      `${folderName}/${MUSIC_CATALOG_DEFAULTS.trackFilePrefix}${num}${MUSIC_CATALOG_DEFAULTS.trackFileExtension}`;
    const itemHasAudio =
      typeof def.hasAudio === 'boolean' ? def.hasAudio : Boolean(hasAudio);

    catalogEntries[key] = {
      key,
      preset,
      folderName,
      label: def.label || `${preset} Track ${num}`,
      fileName,
      hasAudio: itemHasAudio,
      previewUrl: itemHasAudio
        ? `${MUSIC_CATALOG_DEFAULTS.clientMusicPreviewBasePath}/${fileName}`
        : null,
      defaultVolume:
        typeof def.defaultVolume === 'number'
          ? def.defaultVolume
          : defaultVolume,
      moods:
        Array.isArray(def.moods) && def.moods.length > 0
          ? def.moods
          : [preset]
    };

    poolKeys.push(key);
  }

  return { preset, folderName, catalogEntries, poolKeys };
}

const PRESET_DEFINITIONS = [
  buildPresetTracks({
    preset: 'default',
    folderName: 'default',
    defaultVolume: 0.18,
    hasAudio: true,
    trackDefs: [
      { label: 'Warm Acoustic Balance', moods: ['default', 'warm', 'storytelling', 'clear'] },
      { label: 'Soft Everyday Piano', moods: ['default', 'calm', 'educational', 'warm'] },
      { label: 'Gentle Ambient Bed', moods: ['default', 'calm', 'ambient', 'smooth'] },
      { label: 'Easygoing Lo-Fi Pulse', moods: ['default', 'casual', 'modern', 'relaxed'] },
      { label: 'Curious Discovery Keys', moods: ['default', 'curious', 'educational', 'light'] },
      { label: 'Clean Narrative Underscore', moods: ['default', 'storytelling', 'direct', 'steady'] },
      { label: 'Light Uplift Strings', moods: ['default', 'inspiring', 'upbeat', 'warm'] },
      { label: 'Subtle Life & Tech Beat', moods: ['default', 'modern', 'analytical', 'steady'] },
      { label: 'Quiet Evening Pad', moods: ['default', 'night', 'calm', 'reflective'] },
      { label: 'Versatile All-Rounder Bed', moods: ['default', 'versatile', 'clear', 'balanced'] }
    ]
  }),
  buildPresetTracks({
    preset: 'cinematic',
    folderName: 'cinematic',
    defaultVolume: 0.21,
    hasAudio: true,
    trackDefs: [
      { label: 'Emotional Cinematic Piano', moods: ['cinematic', 'emotional', 'storytelling', 'warm'] },
      { label: 'Sweeping Orchestral Strings', moods: ['cinematic', 'dramatic', 'epic', 'inspiring'] },
      { label: 'Modern Trailer Underscore', moods: ['cinematic', 'tense', 'rivalry', 'modern'] },
      { label: 'Hopeful Horizon Score', moods: ['cinematic', 'inspiring', 'hopeful', 'calm'] },
      { label: 'Dramatic Finale Pad', moods: ['cinematic', 'dramatic', 'intense', 'closing'] },
      { label: 'Atmospheric Film Score', moods: ['cinematic', 'atmospheric', 'documentary', 'slow'] },
      { label: 'Rising Tension Strings', moods: ['cinematic', 'tense', 'suspense', 'building'] },
      { label: 'Minimalist Cinematic Pulse', moods: ['cinematic', 'analytical', 'modern', 'steady'] },
      { label: 'Bittersweet Memory Keys', moods: ['cinematic', 'melancholic', 'nostalgic', 'emotional'] },
      { label: 'Grand Adventure Bed', moods: ['cinematic', 'adventure', 'energetic', 'bold'] }
    ]
  }),
  buildPresetTracks({
    preset: 'educational',
    folderName: 'educational',
    defaultVolume: 0.19,
    hasAudio: true,
    trackDefs: [
      { label: 'Calm Explainer Piano', moods: ['educational', 'clear', 'calm'] },
      { label: 'Warm Acoustic Discovery', moods: ['educational', 'storytelling', 'warm'] },
      { label: 'Soft Ambient Focus', moods: ['educational', 'analytical', 'calm'] },
      { label: 'Gentle Curiosity Keys', moods: ['educational', 'curious', 'light'] },
      { label: 'Inspiring Light Strings', moods: ['educational', 'inspiring', 'storytelling'] },
      { label: 'Clean Minimalist Pulse', moods: ['educational', 'modern', 'analytical'] },
      { label: 'Thoughtful Documentary Pad', moods: ['educational', 'documentary', 'serious'] },
      { label: 'Friendly Lo-Fi Study', moods: ['educational', 'casual', 'warm'] },
      { label: 'Hopeful Acoustic Guitar', moods: ['educational', 'inspiring', 'clear'] },
      { label: 'Subtle Tech & Science Bed', moods: ['educational', 'science', 'modern'] }
    ]
  }),
  buildPresetTracks({
    preset: 'storytelling',
    folderName: 'storytelling',
    defaultVolume: 0.2,
    hasAudio: true,
    trackDefs: [
      { label: 'Series Tension Pulse', moods: ['storytelling', 'tense', 'suspense', 'modern'] },
      { label: 'Dark Drama Synth', moods: ['storytelling', 'dramatic', 'dark', 'narrative'] },
      { label: 'Mystery Finale Underscore', moods: ['storytelling', 'mystery', 'intense', 'closing'] },
      { label: 'Cold Investigation Bed', moods: ['storytelling', 'investigative', 'calm', 'serious'] },
      { label: 'Rivalry & Betrayal Keys', moods: ['storytelling', 'rivalry', 'dramatic', 'tense'] },
      { label: 'Midnight Episode Pad', moods: ['storytelling', 'night', 'atmospheric', 'slow'] },
      { label: 'Propulsive Thriller Beat', moods: ['storytelling', 'thriller', 'fast', 'driving'] },
      { label: 'Emotional Turning Point', moods: ['storytelling', 'emotional', 'warm'] },
      { label: 'Subtle Paranoia Bass', moods: ['storytelling', 'suspense', 'subtle', 'dark'] },
      { label: 'Cliffhanger Drone', moods: ['storytelling', 'tense', 'building', 'dramatic'] }
    ]
  }),
  buildPresetTracks({
    preset: 'animated_entertainment',
    folderName: 'animated_entertainment',
    defaultVolume: 0.21,
    hasAudio: true,
    trackDefs: [
      { label: 'Playful Animation Bounce', moods: ['animated_entertainment', 'upbeat', 'fun', 'light'] },
      { label: 'Bright Character Groove', moods: ['animated_entertainment', 'energetic', 'bright', 'casual'] },
      { label: 'Whimsical Adventure Keys', moods: ['animated_entertainment', 'adventure', 'curious', 'playful'] },
      { label: 'Snappy Cartoon Beat', moods: ['animated_entertainment', 'fast', 'energetic', 'fun'] },
      { label: 'Cheerful Story Bed', moods: ['animated_entertainment', 'warm', 'upbeat', 'storytelling'] },
      { label: 'Dynamic Scene Underscore', moods: ['animated_entertainment', 'dynamic', 'modern', 'energetic'] },
      { label: 'Lighthearted Comedy Plucks', moods: ['animated_entertainment', 'humor', 'fun', 'light'] },
      { label: 'Vibrant Episode Pulse', moods: ['animated_entertainment', 'energetic', 'upbeat', 'bold'] },
      { label: 'Curious Wonder Pad', moods: ['animated_entertainment', 'curious', 'magical', 'calm'] },
      { label: 'Catchy Outro Loop', moods: ['animated_entertainment', 'upbeat', 'fun', 'closing'] }
    ]
  }),
  buildPresetTracks({
    preset: 'viral_social',
    folderName: 'viral_social',
    defaultVolume: 0.22,
    hasAudio: true,
    trackDefs: [
      { label: 'Chill Lo-Fi Hook', moods: ['viral_social', 'casual', 'trending', 'warm'] },
      { label: 'Smooth Viral Groove', moods: ['viral_social', 'trending', 'modern', 'upbeat'] },
      { label: 'Late Night Scroll Beat', moods: ['viral_social', 'night', 'chill', 'storytelling'] },
      { label: 'Sunny Short Beat', moods: ['viral_social', 'upbeat', 'bright', 'fun'] },
      { label: 'Subtle Chill Beat', moods: ['viral_social', 'cool', 'modern', 'rivalry'] },
      { label: 'Curiosity Lo-Fi Keys', moods: ['viral_social', 'curious', 'storytelling', 'casual'] },
      { label: 'Fast Trend Pulse', moods: ['viral_social', 'fast', 'trending', 'energetic'] },
      { label: 'Clean Chill Bed', moods: ['viral_social', 'modern', 'steady', 'cool'] },
      { label: 'Playful Bounce Beat', moods: ['viral_social', 'fun', 'upbeat', 'light'] },
      { label: 'Easy Loop Underscore', moods: ['viral_social', 'calm', 'casual', 'direct'] }
    ]
  }),
  buildPresetTracks({
    preset: 'motivational',
    folderName: 'motivational',
    defaultVolume: 0.21,
    hasAudio: true,
    trackDefs: [
      { label: 'Rising Horizon Strings', moods: ['motivational', 'inspiring', 'hopeful', 'warm'] },
      { label: 'Resolute Mindset Pulse', moods: ['motivational', 'determined', 'steady', 'bold'] },
      { label: 'Uplifting Piano Climb', moods: ['motivational', 'emotional', 'inspiring', 'clear'] },
      { label: 'Breakthrough Synth Bed', moods: ['motivational', 'energetic', 'building', 'modern'] },
      { label: 'Steady Journey Underscore', moods: ['motivational', 'reflective', 'calm', 'forward'] },
      { label: 'Empowering Finale Score', moods: ['motivational', 'dramatic', 'inspiring', 'closing'] },
      { label: 'Warm Purpose Pad', moods: ['motivational', 'warm', 'calm', 'supportive'] },
      { label: 'Focused Action Beat', moods: ['motivational', 'driving', 'clear', 'steady'] },
      { label: 'Morning Clarity Keys', moods: ['motivational', 'light', 'hopeful', 'calm'] },
      { label: 'Lasting Impact Bed', moods: ['motivational', 'inspiring', 'storytelling', 'strong'] }
    ]
  }),
  buildPresetTracks({
    preset: 'tech_futuristic',
    folderName: 'tech_futuristic',
    defaultVolume: 0.19,
    hasAudio: true,
    trackDefs: [
      { label: 'Clean Tech Pulse', moods: ['tech_futuristic', 'modern', 'tech', 'analytical'] },
      { label: 'Future Innovation Pad', moods: ['tech_futuristic', 'futuristic', 'calm', 'inspiring'] },
      { label: 'Minimalist Data Groove', moods: ['tech_futuristic', 'analytical', 'steady', 'clear'] },
      { label: 'Soft Cyber Arpeggio', moods: ['tech_futuristic', 'modern', 'curious', 'fast'] },
      { label: 'Product Launch Bed', moods: ['tech_futuristic', 'energetic', 'upbeat', 'modern'] },
      { label: 'AI & Neural Ambient', moods: ['tech_futuristic', 'deep', 'calm', 'futuristic'] },
      { label: 'Smart Interface Beat', moods: ['tech_futuristic', 'direct', 'steady', 'clean'] },
      { label: 'Glass & Circuit Keys', moods: ['tech_futuristic', 'light', 'clear', 'educational'] },
      { label: 'Next-Gen Momentum', moods: ['tech_futuristic', 'driving', 'fast', 'rivalry'] },
      { label: 'Horizon Tech Underscore', moods: ['tech_futuristic', 'storytelling', 'modern', 'warm'] }
    ]
  }),
  buildPresetTracks({
    preset: 'travel_nature',
    folderName: 'travel_nature',
    defaultVolume: 0.2,
    hasAudio: true,
    trackDefs: [
      { label: 'Wide Horizon Ambient', moods: ['travel_nature', 'calm', 'atmospheric', 'open'] },
      { label: 'Warm Acoustic Journey', moods: ['travel_nature', 'warm', 'storytelling', 'light'] },
      { label: 'Forest Mist Pad', moods: ['travel_nature', 'nature', 'peaceful', 'calm'] },
      { label: 'Aerial Expedition Strings', moods: ['travel_nature', 'adventure', 'inspiring', 'wide'] },
      { label: 'Coastal Breeze Keys', moods: ['travel_nature', 'relaxed', 'calm', 'sunny'] },
      { label: 'Documentary Field Bed', moods: ['travel_nature', 'documentary', 'observational', 'steady'] },
      { label: 'Mountain Dawn Score', moods: ['travel_nature', 'hopeful', 'calm', 'emotional'] },
      { label: 'City Walk Groove', moods: ['travel_nature', 'modern', 'casual', 'upbeat'] },
      { label: 'Quiet Wilderness Synth', moods: ['travel_nature', 'ambient', 'reflective', 'slow'] },
      { label: 'Scenic Vista Underscore', moods: ['travel_nature', 'warm', 'clear', 'balanced'] }
    ]
  }),
  buildPresetTracks({
    preset: 'corporate_pro',
    folderName: 'corporate_pro',
    defaultVolume: 0.16,
    hasAudio: false
  }),
  buildPresetTracks({
    preset: 'horror_mystery',
    folderName: 'horror_mystery',
    defaultVolume: 0.2,
    hasAudio: true,
    trackDefs: [
      { label: 'Dark Mystery Drone', moods: ['horror_mystery', 'mystery', 'eerie', 'ambient'] },
      { label: 'Melancholic Noir Piano', moods: ['horror_mystery', 'noir', 'sad', 'investigative'] },
      { label: 'Slow Thriller Tension', moods: ['horror_mystery', 'suspense', 'tense', 'thriller'] },
      { label: 'Shadowy Ambient Pad', moods: ['horror_mystery', 'dark', 'atmospheric', 'calm'] },
      { label: 'Unsolved Case Underscore', moods: ['horror_mystery', 'investigative', 'documentary', 'mystery'] },
      { label: 'Low Cello Suspense', moods: ['horror_mystery', 'dramatic', 'tense', 'cinematic'] },
      { label: 'Midnight Fog Synth', moods: ['horror_mystery', 'night', 'eerie', 'slow'] },
      { label: 'Quiet Paranoia Pulse', moods: ['horror_mystery', 'suspense', 'subtle', 'rivalry'] },
      { label: 'Haunting Keys', moods: ['horror_mystery', 'eerie', 'storytelling'] },
      { label: 'Deep Abyssal Texture', moods: ['horror_mystery', 'deep', 'dark', 'ominous'] }
    ]
  }),
  buildPresetTracks({
    preset: 'humor_comedy',
    folderName: 'humor_comedy',
    defaultVolume: 0.2,
    hasAudio: false
  }),
  buildPresetTracks({
    preset: 'biographies',
    folderName: 'biographies',
    defaultVolume: 0.19,
    hasAudio: false
  }),
  buildPresetTracks({
    preset: 'finance_business',
    folderName: 'finance_business',
    defaultVolume: 0.17,
    hasAudio: false
  }),
  buildPresetTracks({
    preset: 'reviews_comparisons',
    folderName: 'reviews_comparisons',
    defaultVolume: 0.18,
    hasAudio: false
  }),
  buildPresetTracks({
    preset: 'minimalist',
    folderName: 'minimalistic',
    defaultVolume: 0.16,
    hasAudio: true,
    trackDefs: [
      { label: 'Clean Minimal Piano', moods: ['minimalist', 'minimal', 'calm', 'clear'] },
      { label: 'Open Space Ambient', moods: ['minimalist', 'calm', 'atmospheric', 'light'] },
      { label: 'Soft Pulse Minimal', moods: ['minimalist', 'modern', 'steady', 'analytical'] },
      { label: 'Single Note Echo Keys', moods: ['minimalist', 'quiet', 'reflective', 'storytelling'] },
      { label: 'Gentle Pluck Loop', moods: ['minimalist', 'warm', 'light', 'curious'] },
      { label: 'Airy Synth Wash', moods: ['minimalist', 'peaceful', 'smooth', 'calm'] },
      { label: 'Crisp Acoustic Plucks', moods: ['minimalist', 'clear', 'direct', 'modern'] },
      { label: 'Subtle Lo-Fi Minimal', moods: ['minimalist', 'casual', 'relaxed', 'warm'] },
      { label: 'Pure White Pad', moods: ['minimalist', 'ambient', 'quiet', 'focus'] },
      { label: 'Balanced Metro Bed', moods: ['minimalist', 'steady', 'clean', 'direct'] }
    ]
  }),
  buildPresetTracks({
    preset: 'how_to_tutorials',
    count: 1,
    trackDefs: [{ fileName: 'tech_modern.mp3', label: 'Tech Modern' }]
  }),
  buildPresetTracks({
    preset: 'documentary_informative',
    count: 1,
    trackDefs: [{ fileName: 'cinematic_tension.mp3', label: 'Cinematic Tension' }]
  }),
  buildPresetTracks({
    preset: 'marketing_promotional',
    count: 1,
    trackDefs: [{ fileName: 'upbeat_hype.mp3', label: 'Upbeat Hype' }]
  })
];

const MUSIC_CATALOG = PRESET_DEFINITIONS.reduce((acc, entry) => {
  Object.assign(acc, entry.catalogEntries);
  return acc;
}, {});

const PRESET_MUSIC_POOLS = PRESET_DEFINITIONS.reduce((acc, entry) => {
  acc[entry.preset] = entry.poolKeys;
  return acc;
}, {});

function getKnownPresetKeys() {
  return [
    ...Object.keys(PRESET_SUBTITLE_STYLES || {}),
    ...Object.keys(SUBTITLE_STYLE_CATALOG || {}),
    ...Object.keys(BASE_PRESET_MODIFIERS || {})
  ];
}

function resolveCatalogPresetKey(
  rawPreset = MUSIC_CATALOG_DEFAULTS.defaultPreset
) {
  const candidate = String(rawPreset || MUSIC_CATALOG_DEFAULTS.defaultPreset)
    .trim()
    .toLowerCase();

  if (PRESET_MUSIC_POOLS[candidate]) {
    return candidate;
  }

  const aliasTarget = PRESET_ALIASES?.[candidate];
  if (aliasTarget && PRESET_MUSIC_POOLS[aliasTarget]) {
    return aliasTarget;
  }

  if (typeof resolveBasePresetKey === 'function') {
    const baseKey = resolveBasePresetKey(candidate);
    if (baseKey && PRESET_MUSIC_POOLS[baseKey]) {
      return baseKey;
    }
    const baseAlias = baseKey && PRESET_ALIASES?.[baseKey];
    if (baseAlias && PRESET_MUSIC_POOLS[baseAlias]) {
      return baseAlias;
    }
  }

  const knownKeys = getKnownPresetKeys();
  if (knownKeys.includes(candidate) && PRESET_MUSIC_POOLS[candidate]) {
    return candidate;
  }

  return MUSIC_CATALOG_DEFAULTS.defaultPreset;
}

function pickRandomItem(items) {
  return items[Math.floor(Math.random() * items.length)];
}

function getFallbackTrack() {
  return (
    MUSIC_CATALOG[MUSIC_CATALOG_DEFAULTS.fallbackTrackKey] ||
    MUSIC_CATALOG.default_01 ||
    MUSIC_CATALOG.educational_01 ||
    Object.values(MUSIC_CATALOG)[0]
  );
}

function selectTrackForUserAndPreset({
  userId = MUSIC_CATALOG_DEFAULTS.defaultUserId,
  preset = MUSIC_CATALOG_DEFAULTS.defaultPreset,
  explicitTrack,
  mood = '',
  tone = ''
}) {
  if (explicitTrack && MUSIC_CATALOG[explicitTrack]) {
    return {
      item: MUSIC_CATALOG[explicitTrack],
      selectionMode: 'explicit_track',
      cycleReset: false
    };
  }

  const resolvedPreset = resolveCatalogPresetKey(preset);
  const poolKeys =
    PRESET_MUSIC_POOLS[resolvedPreset] ||
    PRESET_MUSIC_POOLS[MUSIC_CATALOG_DEFAULTS.defaultPreset] ||
    [];
  let candidates = poolKeys
    .map((key) => MUSIC_CATALOG[key])
    .filter((item) => item && item.hasAudio !== false);

  if (candidates.length === 0) {
    const defaultPool = PRESET_MUSIC_POOLS[MUSIC_CATALOG_DEFAULTS.defaultPreset] || [];
    candidates = defaultPool
      .map((key) => MUSIC_CATALOG[key])
      .filter((item) => item && item.hasAudio !== false);
  }

  if (candidates.length === 0) {
    candidates = [getFallbackTrack()];
  }

  const hint = `${mood} ${tone}`.toLowerCase().trim();
  const moodMatched = hint
    ? candidates.filter((item) =>
        (item.moods || []).some((m) => hint.includes(String(m).toLowerCase()))
      )
    : [];

  const activePool = moodMatched.length > 0 ? moodMatched : candidates;
  const safeUserId = String(userId || MUSIC_CATALOG_DEFAULTS.defaultUserId);
  const historyKey = `${safeUserId}:${resolvedPreset}`;

  let state = USER_PRESET_MUSIC_HISTORY.get(historyKey);
  if (!state) {
    state = { usedKeys: new Set(), lastKey: null };
    USER_PRESET_MUSIC_HISTORY.set(historyKey, state);
  }

  let available = activePool.filter((item) => !state.usedKeys.has(item.key));
  let cycleReset = false;

  // Al completar las pistas disponibles en el ciclo, resetea para iniciar un nuevo ciclo
  if (available.length === 0) {
    state.usedKeys.clear();
    cycleReset = true;
    available =
      activePool.length > 1
        ? activePool.filter((item) => item.key !== state.lastKey)
        : activePool;
  }

  const chosen = pickRandomItem(available);
  state.usedKeys.add(chosen.key);
  state.lastKey = chosen.key;

  return {
    item: chosen,
    selectionMode:
      moodMatched.length > 0 ? 'mood_matched_rotation' : 'preset_rotation',
    cycleReset
  };
}

function getStudioLiteMusicOptions(rawPreset = MUSIC_CATALOG_DEFAULTS.defaultPreset) {
  const resolvedPreset = resolveCatalogPresetKey(rawPreset);
  const poolKeys =
    PRESET_MUSIC_POOLS[resolvedPreset] ||
    PRESET_MUSIC_POOLS[MUSIC_CATALOG_DEFAULTS.defaultPreset] ||
    [];

  const trackOptions = poolKeys
    .slice(0, MUSIC_CATALOG_DEFAULTS.wizardTracksPerPreset)
    .map((trackKey) => {
      const item = MUSIC_CATALOG[trackKey];
      const hasAudio = Boolean(item?.hasAudio);
      return {
        id: trackKey,
        key: trackKey,
        mode: 'track',
        label: item?.label || trackKey,
        moods: Array.isArray(item?.moods) ? item.moods : [],
        defaultVolume:
          item?.defaultVolume ?? MUSIC_CATALOG_DEFAULTS.defaultVolume,
        hasAudio,
        previewUrl: hasAudio ? item.previewUrl : null,
        availableForPlan: hasAudio
      };
    });

  return {
    preset: resolvedPreset,
    defaultSelectionId: 'auto_mix',
    options: [
      {
        id: 'auto_mix',
        key: 'auto_mix',
        mode: 'auto_mix',
        label: 'Preset auto mix',
        description:
          'Selected automatically from the Gemini script recommendation and preset',
        hasAudio: false,
        previewUrl: null,
        availableForPlan: true
      },
      ...trackOptions,
      {
        id: 'no_music',
        key: 'no_music',
        mode: 'none',
        label: 'No music',
        description: 'Generate video without background music',
        hasAudio: false,
        previewUrl: null,
        availableForPlan: true
      }
    ]
  };
}

module.exports = {
  MUSIC_CATALOG,
  PRESET_MUSIC_POOLS,
  selectTrackForUserAndPreset,
  getFallbackTrack,
  getStudioLiteMusicOptions
};