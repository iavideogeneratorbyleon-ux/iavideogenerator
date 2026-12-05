import { useEffect, useMemo, useRef, useState, type MouseEvent } from "react";
import { useTranslation } from "../../hooks/useTranslations";
import { InfoPopover } from "../ui/InfoPopover/InfoPopover";
import { type VoiceOptionItem } from "./StudioLiteWorkspaceWizard";
import {
  getPlanWizardPolicy,
  type PlanTier,
  type WizardNarrationMode,
} from "./wizardPlanConfig";
import styles from "./WizardStep4.module.css";

export type WizardStep4ErrorField =
  | "voice"
  | "music"
  | "narrationStructure"
  | null;

export interface CatalogVoiceOption extends VoiceOptionItem {
  trending?: boolean;
  isNew?: boolean;
  availableForPlan?: boolean;
}

export type MusicOptionMode = "auto_mix" | "track" | "none";

export interface CatalogMusicOption {
  id: string;
  key: string;
  mode: MusicOptionMode;
  label: string;
  description?: string;
  moods?: string[];
  defaultVolume?: number;
  hasAudio?: boolean;
  previewUrl?: string | null;
  availableForPlan?: boolean;
  bpm?: number;
  durationSec?: number;
  title?: { en: string; es: string };
  mood?: { en: string; es: string };
}

export interface PresetMusicTrack {
  key: string;
  title: { en: string; es: string };
  mood: { en: string; es: string };
  bpm?: number;
  durationSec?: number;
  hasAudio?: boolean;
  availableForPlan?: boolean;
  previewUrl?: string | null;
}

interface WizardStep4Props {
  voice: string;
  narrationMode: WizardNarrationMode;
  customNarrationHook: string;
  customOutroCta: string;
  presetId: string;
  selectedMusicKey?: string;
  musicOptions?: CatalogMusicOption[];
  planTier: PlanTier;
  promptText: string;
  voices: CatalogVoiceOption[];
  errorField?: WizardStep4ErrorField;
  errorNonce?: number;
  onVoiceChange: (voiceId: string) => void;
  onNarrationModeChange: (mode: WizardNarrationMode) => void;
  onCustomNarrationHookChange: (hook: string) => void;
  onCustomOutroCtaChange: (cta: string) => void;
  onMusicChange?: (musicKey: string) => void;
}

const API_BASE_URL = import.meta.env?.VITE_API_URL || "http://localhost:3030";
const VOICE_PREVIEW_ENDPOINT =
  import.meta.env?.VITE_VOICE_PREVIEW_ENDPOINT || "/api/voice/preview";

const SAMPLE_VOICE_TEXT: Record<"es" | "en", string> = {
  es: "Hola, esta es una muestra rápida de cómo suena esta voz para tu video en Studio Lite.",
  en: "Hello, this is a quick sample of how this voice sounds for your Studio Lite video.",
};

const NARRATION_OPTIONS: Array<{
  id: WizardNarrationMode;
  badge: { en: string; es: string };
  label: { en: string; es: string };
  description: { en: string; es: string };
}> = [
  {
    id: "hook_and_cta",
    badge: { en: "Standard", es: "Estándar" },
    label: { en: "Intro Hook & Outro CTA", es: "Intro Hook y Outro CTA" },
    description: {
      en: "Opens with an attention hook, delivers the core narrative, and closes with a call to action.",
      es: "Abre con un gancho inicial, desarrolla el tema y cierra con un llamado a la acción.",
    },
  },
  {
    id: "continuous",
    badge: { en: "Flow", es: "Continuo" },
    label: {
      en: "Continuous (No Hook / CTA)",
      es: "Narración Continua (sin Hook/CTA)",
    },
    description: {
      en: "Unbroken narrative flow without intro hook or closing call to action.",
      es: "Flujo narrativo corrido sin gancho de apertura ni cierre promocional.",
    },
  },
  {
    id: "custom",
    badge: { en: "Plan+", es: "Plan+" },
    label: { en: "Custom Hook / Outro CTA", es: "Gancho / Outro CTA Custom" },
    description: {
      en: "Specify your own opening hook and closing call to action within your plan character limit.",
      es: "Define tu propia apertura y llamado a la acción final según el límite de tu plan.",
    },
  },
];

const MUSIC_ARCHETYPES: Array<{
  suffix: string;
  enTitle: string;
  esTitle: string;
  enMood: string;
  esMood: string;
  bpm: number;
  durationSec: number;
}> = [
  {
    suffix: "track_01",
    enTitle: "Soft Horizon",
    esTitle: "Horizonte Suave",
    enMood: "Warm Ambient",
    esMood: "Ambiental Cálido",
    bpm: 78,
    durationSec: 45,
  },
  {
    suffix: "track_02",
    enTitle: "Steady Momentum",
    esTitle: "Pulso Constante",
    enMood: "Gentle Pulse",
    esMood: "Pulso Suave",
    bpm: 96,
    durationSec: 40,
  },
  {
    suffix: "track_03",
    enTitle: "Clear Ascent",
    esTitle: "Impulso Claro",
    enMood: "Uplifting & Clean",
    esMood: "Inspirador y Limpio",
    bpm: 108,
    durationSec: 50,
  },
  {
    suffix: "track_04",
    enTitle: "Quiet Focus",
    esTitle: "Enfoque Sereno",
    enMood: "Minimalist Underscore",
    esMood: "Fondo Minimalista",
    bpm: 84,
    durationSec: 42,
  },
  {
    suffix: "track_05",
    enTitle: "Forward Motion",
    esTitle: "Avance Dinámico",
    enMood: "Modern Rhythmic",
    esMood: "Rítmico Moderno",
    bpm: 116,
    durationSec: 38,
  },
  {
    suffix: "track_06",
    enTitle: "Deep Echoes",
    esTitle: "Ecos Profundos",
    enMood: "Cinematic & Atmospheric",
    esMood: "Atmosférico",
    bpm: 72,
    durationSec: 48,
  },
];

function formatPresetLabel(presetId: string): string {
  const normalized = (presetId || "default")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, "_");
  return (
    normalized
      .split(/[_-]+/)
      .filter(Boolean)
      .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
      .join(" ") || "Default"
  );
}

function getFallbackTracksForPreset(presetId: string): PresetMusicTrack[] {
  const normalizedPreset = (presetId || "default")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, "_");
  const formattedPresetLabel = formatPresetLabel(normalizedPreset);

  return MUSIC_ARCHETYPES.map((arch, idx) => ({
    key: `${normalizedPreset}_${String(idx + 1).padStart(2, "0")}`,
    title: {
      en: `${formattedPresetLabel} · ${arch.enTitle}`,
      es: `${formattedPresetLabel} · ${arch.esTitle}`,
    },
    mood: {
      en: `${arch.enMood} #${idx + 1}`,
      es: `${arch.esMood} #${idx + 1}`,
    },
    bpm: arch.bpm,
    durationSec: arch.durationSec,
    hasAudio: true,
    availableForPlan: true,
    previewUrl: `/audio/music/${normalizedPreset}/${arch.suffix}.mp3`,
  }));
}

function getStaticVoicePreviewUrl(voiceId: string): string {
  const safeKey = String(voiceId || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, "");
  return `/audio/voices/${safeKey}.mp3`;
}

function VoiceAvatarImage({ voiceId, alt }: { voiceId: string; alt: string }) {
  const [hidden, setHidden] = useState(false);
  if (hidden) return null;

  return (
    <img
      src={`/images/wizard/voices/${voiceId}.png`}
      alt={alt}
      loading="lazy"
      onError={() => setHidden(true)}
      className={styles.voiceAvatar}
    />
  );
}

function WizardStep4({
  voice,
  narrationMode,
  customNarrationHook,
  customOutroCta,
  presetId,
  selectedMusicKey = "auto_mix",
  musicOptions,
  planTier,
  promptText,
  voices,
  errorField = null,
  errorNonce = 0,
  onVoiceChange,
  onNarrationModeChange,
  onCustomNarrationHookChange,
  onCustomOutroCtaChange,
  onMusicChange,
}: WizardStep4Props) {
  const { language } = useTranslation();
  const isSpanish = language === "es";
  const lang: "es" | "en" = isSpanish ? "es" : "en";
  const policy = getPlanWizardPolicy(planTier);

  const voiceSectionRef = useRef<HTMLElement | null>(null);
  const musicSectionRef = useRef<HTMLElement | null>(null);
  const narrationSectionRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!errorField) return;
    const targetEl =
      errorField === "voice"
        ? voiceSectionRef.current
        : errorField === "music"
        ? musicSectionRef.current
        : narrationSectionRef.current;

    targetEl?.scrollIntoView({
      behavior: "smooth",
      block: "center",
    });
  }, [errorField, errorNonce]);

  const [previewingVoiceId, setPreviewingVoiceId] = useState<string | null>(
    null
  );
  const [previewingMusicKey, setPreviewingMusicKey] = useState<string | null>(
    null
  );
  const [audioNotice, setAudioNotice] = useState<string>("");
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const objectUrlRef = useRef<string | null>(null);

  const stopCurrentAudio = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      audioRef.current = null;
    }
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      stopCurrentAudio();
    };
  }, []);

  const orderedVoices = useMemo(() => {
    const langVoices = voices.filter((v) => v.language === lang);
    const otherVoices = voices.filter((v) => v.language !== lang);
    return [...langVoices, ...otherVoices];
  }, [lang, voices]);

  const { autoMixOption, presetTracks, noMusicOption } = useMemo(() => {
    const catalogTracks = Array.isArray(musicOptions)
      ? musicOptions.filter((opt) => opt.mode === "track")
      : [];

    const autoFromCatalog = Array.isArray(musicOptions)
      ? musicOptions.find((opt) => opt.mode === "auto_mix")
      : undefined;

    const noneFromCatalog = Array.isArray(musicOptions)
      ? musicOptions.find((opt) => opt.mode === "none")
      : undefined;

    const mappedTracks: PresetMusicTrack[] =
      catalogTracks.length > 0
        ? catalogTracks.map((opt, idx) => {
            const arch = MUSIC_ARCHETYPES[idx % MUSIC_ARCHETYPES.length];
            const moodText =
              Array.isArray(opt.moods) && opt.moods.length > 0
                ? opt.moods.slice(0, 2).join(" · ")
                : isSpanish
                ? arch.esMood
                : arch.enMood;

            return {
              key: opt.key || opt.id,
              title: opt.title || {
                en: opt.label || opt.key,
                es: opt.label || opt.key,
              },
              mood: opt.mood || {
                en: moodText,
                es: moodText,
              },
              bpm: opt.bpm ?? arch.bpm,
              durationSec: opt.durationSec ?? arch.durationSec,
              hasAudio:
                typeof opt.hasAudio === "boolean"
                  ? opt.hasAudio
                  : Boolean(opt.previewUrl),
              availableForPlan:
                typeof opt.availableForPlan === "boolean"
                  ? opt.availableForPlan
                  : true,
              previewUrl: opt.previewUrl ?? null,
            };
          })
        : getFallbackTracksForPreset(presetId);

    return {
      autoMixOption: {
        key: autoFromCatalog?.key || autoFromCatalog?.id || "auto_mix",
        label: autoFromCatalog?.label,
        description: autoFromCatalog?.description,
      },
      presetTracks: mappedTracks,
      noMusicOption: {
        key: noneFromCatalog?.key || noneFromCatalog?.id || "none",
        label: noneFromCatalog?.label,
        description: noneFromCatalog?.description,
      },
    };
  }, [isSpanish, musicOptions, presetId]);

  const normalizedSelectedMusicKey =
    selectedMusicKey === "auto_preset" ? "auto_mix" : selectedMusicKey;

  const canUseCustom =
    policy.allowedNarrationModes.includes("custom") &&
    policy.allowCustomNarrationHooks;

  const playAudioFromSrc = async (
    audioSrc: string,
    onFinished: () => void,
    onFailed: () => void
  ) => {
    const isClientVoiceAsset = audioSrc.startsWith("/audio/voices/");
    const resolvedSrc =
      audioSrc.startsWith("/") && !isClientVoiceAsset
        ? `${API_BASE_URL}${audioSrc}`
        : audioSrc;

    const audio = new Audio();
    audio.preload = "none";
    audio.src = resolvedSrc;
    audioRef.current = audio;

    audio.onended = () => {
      stopCurrentAudio();
      onFinished();
    };
    audio.onerror = () => {
      stopCurrentAudio();
      onFailed();
    };

    await audio.play();
  };

  const handlePlayVoicePreview = async (
    voiceItem: CatalogVoiceOption,
    e?: MouseEvent<HTMLButtonElement>
  ) => {
    if (e) {
      e.stopPropagation();
    }
    setAudioNotice("");
    setPreviewingMusicKey(null);

    if (previewingVoiceId === voiceItem.id) {
      stopCurrentAudio();
      setPreviewingVoiceId(null);
      return;
    }

    stopCurrentAudio();
    setPreviewingVoiceId(voiceItem.id);

    const staticPreviewUrl = getStaticVoicePreviewUrl(voiceItem.id);

    try {
      await playAudioFromSrc(
        staticPreviewUrl,
        () => setPreviewingVoiceId(null),
        async () => {
          try {
            const token = localStorage.getItem("cempa_token");
            const headers: Record<string, string> = {
              "Content-Type": "application/json",
            };
            if (token) {
              headers.Authorization = `Bearer ${token}`;
            }

            const customSnippet = promptText.trim().slice(0, 140);
            const sampleText =
              customSnippet.length >= 12
                ? customSnippet
                : SAMPLE_VOICE_TEXT[lang];

            const response = await fetch(
              `${API_BASE_URL}${VOICE_PREVIEW_ENDPOINT}`,
              {
                method: "POST",
                headers,
                body: JSON.stringify({
                  voiceId: voiceItem.voiceId,
                  voiceKey: voiceItem.id,
                  voiceName: voiceItem.voiceName,
                  language: voiceItem.language,
                  text: sampleText,
                }),
              }
            );

            if (!response.ok) {
              throw new Error(`HTTP ${response.status}`);
            }

            const contentType = response.headers.get("content-type") || "";
            let audioSrc = "";

            if (contentType.includes("application/json")) {
              const data = await response.json();
              audioSrc =
                data?.audioUrl ||
                data?.url ||
                (data?.audioBase64
                  ? `data:audio/mpeg;base64,${data.audioBase64}`
                  : "");
            } else {
              const blob = await response.blob();
              objectUrlRef.current = URL.createObjectURL(blob);
              audioSrc = objectUrlRef.current;
            }

            if (!audioSrc) {
              throw new Error("Empty audio preview");
            }

            await playAudioFromSrc(
              audioSrc,
              () => setPreviewingVoiceId(null),
              () => {
                setPreviewingVoiceId(null);
                setAudioNotice(
                  isSpanish
                    ? `Muestra de ${voiceItem.voiceName} no disponible aún.`
                    : `Sample for ${voiceItem.voiceName} is not available yet.`
                );
              }
            );
          } catch {
            stopCurrentAudio();
            setPreviewingVoiceId(null);
            setAudioNotice(
              isSpanish
                ? `Muestra de ${voiceItem.voiceName} no disponible aún.`
                : `Sample for ${voiceItem.voiceName} is not available yet.`
            );
          }
        }
      );
    } catch {
      stopCurrentAudio();
      setPreviewingVoiceId(null);
      setAudioNotice(
        isSpanish
          ? `Muestra de ${voiceItem.voiceName} no disponible aún.`
          : `Sample for ${voiceItem.voiceName} is not available yet.`
      );
    }
  };

  const handleToggleMusicPreview = async (
    track: PresetMusicTrack,
    e: MouseEvent<HTMLButtonElement>
  ) => {
    e.stopPropagation();
    setAudioNotice("");
    setPreviewingVoiceId(null);

    if (previewingMusicKey === track.key) {
      stopCurrentAudio();
      setPreviewingMusicKey(null);
      return;
    }

    stopCurrentAudio();

    if (!track.previewUrl || track.hasAudio === false) {
      setPreviewingMusicKey(null);
      setAudioNotice(
        isSpanish
          ? `Vista previa de "${track.title.es}" aún no disponible en este preset.`
          : `Preview for "${track.title.en}" is not available for this preset yet.`
      );
      return;
    }

    setPreviewingMusicKey(track.key);

    try {
      await playAudioFromSrc(
        track.previewUrl,
        () => setPreviewingMusicKey(null),
        () => {
          setPreviewingMusicKey(null);
          setAudioNotice(
            isSpanish
              ? `Pista "${track.title.es}" lista para usar en el render.`
              : `Track "${track.title.en}" ready for render.`
          );
        }
      );
    } catch {
      stopCurrentAudio();
      setPreviewingMusicKey(null);
      setAudioNotice(
        isSpanish
          ? `Pista "${track.title.es}" lista para usar en el render.`
          : `Track "${track.title.en}" ready for render.`
      );
    }
  };

  return (
    <div className={styles.stepStack}>
      <div>
        <h2 className={styles.stepTitle}>
          {isSpanish
            ? "4. Voz, Música y Estructura de Narración"
            : "4. Narration Voice, Music & Structure"}
          <InfoPopover
            title={isSpanish ? "Audio y Estructura" : "Audio & Structure"}
            text={
              isSpanish
                ? "Escucha una muestra de voz, elige música ambiental para el preset y define cómo abre y cierra la narración."
                : "Preview a narration voice, pick preset background music, and shape how the narration opens and closes."
            }
          />
        </h2>
        <p className={styles.stepSubtitle}>
          {isSpanish
            ? "Elige la voz, la música de fondo para tu preset y la estructura narrativa."
            : "Choose narration voice, preset background music, and narrative structure."}
        </p>
      </div>

      {/* 1. Narrative voice */}
      <section
        key={errorField === "voice" ? `voice-err-${errorNonce}` : "voice-ok"}
        ref={voiceSectionRef}
        className={`${styles.sectionBlock} ${
          errorField === "voice" ? styles.fieldErrorShake : ""
        }`}
      >
        <div className={styles.sectionHeaderRow}>
          <h3 className={styles.sectionHeading}>
            {isSpanish ? "1. Voz de narración" : "1. Narration voice"}
            <InfoPopover
              title={isSpanish ? "Voz de narración" : "Narration voice"}
              text={
                isSpanish
                  ? "Selecciona el locutor y usa Escuchar para probar un fragmento antes de generar."
                  : "Pick your narrator and use Listen to sample a short clip before generating."
              }
            />
          </h3>
        </div>

        <div className={styles.voiceGrid}>
          {orderedVoices.map((item) => {
            const planAllowsVoice =
              item.tier === "free" || policy.allowProVoices;
            const catalogAvailable =
              typeof item.availableForPlan === "boolean"
                ? item.availableForPlan
                : true;
            const isAllowed = planAllowsVoice && catalogAvailable;
            const isSelected = voice === item.id;
            const isPlaying = previewingVoiceId === item.id;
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
              <div
                key={item.id}
                role="button"
                tabIndex={isAllowed ? 0 : -1}
                aria-disabled={!isAllowed}
                onClick={() => {
                  if (isAllowed) {
                    onVoiceChange(item.id);
                  }
                }}
                onKeyDown={(e) => {
                  if (!isAllowed) return;
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    onVoiceChange(item.id);
                  }
                }}
                className={`${styles.voiceCard} ${
                  isSelected ? styles.voiceCardSelected : ""
                } ${!isAllowed ? styles.voiceCardLocked : ""} ${
                  errorField === "voice" ? styles.cardErrorBorder : ""
                }`}
              >
                <div className={styles.voiceTopRow}>
                  <VoiceAvatarImage voiceId={item.id} alt={item.voiceName} />
                  <div className={styles.voiceMainMeta}>
                    <span className={styles.voiceName}>
                      {!isAllowed ? "🔒 " : ""}
                      {item.voiceName}
                    </span>
                    <span className={styles.voiceProfile}>
                      {item.id} · {item.profile}
                    </span>
                  </div>
                  <span className={styles.tierBadge}>
                    {catalogTag ||
                      `${item.language.toUpperCase()} · ${
                        item.tier === "pro"
                          ? isSpanish
                            ? "Plan+"
                            : "Plan+"
                          : isSpanish
                          ? "Gratis"
                          : "Free"
                      }`}
                  </span>
                </div>

                <div className={styles.voiceFooterRow}>
                  <span className={styles.voiceStatusText}>
                    {isPlaying
                      ? isSpanish
                        ? "Escuchando muestra..."
                        : "Playing sample..."
                      : isSelected
                      ? isSpanish
                        ? "Seleccionada"
                        : "Selected"
                      : isSpanish
                      ? "Toca para elegir"
                      : "Tap to select"}
                  </span>

                  <button
                    type="button"
                    disabled={!isAllowed}
                    onClick={(e) => void handlePlayVoicePreview(item, e)}
                    className={`${styles.previewAudioBtn} ${
                      isPlaying ? styles.previewAudioBtnActive : ""
                    }`}
                  >
                    {isPlaying
                      ? isSpanish
                        ? "■ Detener"
                        : "■ Stop"
                      : isSpanish
                      ? "▶ Escuchar"
                      : "▶ Listen"}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 2. Background music (8 options per preset: auto_mix + 6 tracks + none) */}
      <section
        key={errorField === "music" ? `music-err-${errorNonce}` : "music-ok"}
        ref={musicSectionRef}
        className={`${styles.sectionBlock} ${
          errorField === "music" ? styles.fieldErrorShake : ""
        }`}
      >
        <div className={styles.sectionHeaderRow}>
          <h3 className={styles.sectionHeading}>
            {isSpanish
              ? "2. Música de fondo (6 pistas por preset)"
              : "2. Background music (6 tracks per preset)"}
            <InfoPopover
              title={isSpanish ? "Música de fondo" : "Background music"}
              text={
                isSpanish
                  ? "Elige la mezcla automática guiada por el guion y el preset, una de las 6 pistas o sin música."
                  : "Pick the preset auto mix guided by the script and preset, one of 6 tracks, or no music."
              }
            />
          </h3>
          <span className={styles.presetTag}>{presetId || "default"}</span>
        </div>

        <div className={styles.musicGrid}>
          <button
            type="button"
            onClick={() => onMusicChange?.(autoMixOption.key)}
            className={`${styles.musicCard} ${
              normalizedSelectedMusicKey === autoMixOption.key
                ? styles.musicCardSelected
                : ""
            } ${errorField === "music" ? styles.cardErrorBorder : ""}`}
          >
            <div className={styles.cardTitleRow}>
              <span className={styles.cardTitle}>
                {autoMixOption.label ||
                  (isSpanish ? "Preset auto mix" : "Preset auto mix")}
              </span>
              <span className={styles.cardBadge}>AUTO</span>
            </div>
            <p className={styles.cardDesc}>
              {autoMixOption.description ||
                (isSpanish
                  ? `Elige dinámicamente según la recomendación del guion y el preset ${
                      presetId || "default"
                    }.`
                  : `Dynamically picks based on script recommendation and ${
                      presetId || "default"
                    } preset.`)}
            </p>
          </button>

          {presetTracks.map((track) => {
            const isSelected = normalizedSelectedMusicKey === track.key;
            const isPlaying = previewingMusicKey === track.key;
            const hasPreviewAudio = Boolean(
              track.previewUrl && track.hasAudio !== false
            );

            return (
              <div
                key={track.key}
                role="button"
                tabIndex={0}
                onClick={() => onMusicChange?.(track.key)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    onMusicChange?.(track.key);
                  }
                }}
                className={`${styles.musicCard} ${
                  isSelected ? styles.musicCardSelected : ""
                } ${errorField === "music" ? styles.cardErrorBorder : ""}`}
              >
                <div className={styles.cardTitleRow}>
                  <span className={styles.cardTitle}>{track.title[lang]}</span>
                  <span className={styles.cardBadge}>
                    {track.bpm ? `${track.bpm} BPM` : "TRACK"}
                  </span>
                </div>
                <p className={styles.cardDesc}>
                  {track.mood[lang]}
                  {track.durationSec ? ` · ${track.durationSec}s` : ""}
                </p>
                <div className={styles.musicCardFooter}>
                  <span className={styles.musicStateLabel}>
                    {isSelected
                      ? isSpanish
                        ? "Activa"
                        : "Selected"
                      : isSpanish
                      ? "Pista"
                      : "Track"}
                  </span>
                  <button
                    type="button"
                    disabled={!hasPreviewAudio}
                    onClick={(e) => void handleToggleMusicPreview(track, e)}
                    className={`${styles.previewAudioBtn} ${
                      isPlaying ? styles.previewAudioBtnActive : ""
                    }`}
                  >
                    {isPlaying
                      ? isSpanish
                        ? "■ Detener"
                        : "■ Stop"
                      : isSpanish
                      ? "▶ Escuchar"
                      : "▶ Listen"}
                  </button>
                </div>
              </div>
            );
          })}

          <button
            type="button"
            onClick={() => onMusicChange?.(noMusicOption.key)}
            className={`${styles.musicCard} ${
              normalizedSelectedMusicKey === noMusicOption.key
                ? styles.musicCardSelected
                : ""
            } ${errorField === "music" ? styles.cardErrorBorder : ""}`}
          >
            <div className={styles.cardTitleRow}>
              <span className={styles.cardTitle}>
                {noMusicOption.label || (isSpanish ? "Sin música" : "No music")}
              </span>
              <span className={styles.cardBadge}>MUTE</span>
            </div>
            <p className={styles.cardDesc}>
              {noMusicOption.description ||
                (isSpanish
                  ? "Generar video sin música de fondo."
                  : "Generate video without background music.")}
            </p>
          </button>
        </div>

        {audioNotice && (
          <p className={styles.styleNote} role="status">
            {audioNotice}
          </p>
        )}
      </section>

      {/* 3. Narration structure */}
      <section
        key={
          errorField === "narrationStructure"
            ? `narr-err-${errorNonce}`
            : "narr-ok"
        }
        ref={narrationSectionRef}
        className={`${styles.sectionBlock} ${
          errorField === "narrationStructure" ? styles.fieldErrorShake : ""
        }`}
      >
        <div className={styles.sectionHeaderRow}>
          <h3 className={styles.sectionHeading}>
            {isSpanish
              ? "3. Estructura de narración"
              : "3. Narration structure"}
            <InfoPopover
              title={
                isSpanish ? "Estructura de narración" : "Narration structure"
              }
              text={
                isSpanish
                  ? "Controla si el guion incluye gancho inicial y cierre, flujo continuo o frases personalizadas."
                  : "Controls whether narration uses an intro hook and outro CTA, continuous flow, or custom lines."
              }
            />
          </h3>
        </div>

        <div className={styles.narrationGrid}>
          {NARRATION_OPTIONS.map((item) => {
            const isCustomItem = item.id === "custom";
            const isAllowed =
              policy.allowedNarrationModes.includes(item.id) &&
              (!isCustomItem || policy.allowCustomNarrationHooks);
            const isSelected = narrationMode === item.id;

            return (
              <button
                key={item.id}
                type="button"
                disabled={!isAllowed}
                onClick={() => onNarrationModeChange(item.id)}
                className={`${styles.optionCard} ${
                  isSelected ? styles.optionCardSelected : ""
                } ${!isAllowed ? styles.optionCardLocked : ""} ${
                  errorField === "narrationStructure"
                    ? styles.cardErrorBorder
                    : ""
                }`}
              >
                <div className={styles.cardTitleRow}>
                  <span className={styles.cardTitle}>
                    {!isAllowed ? "🔒 " : ""}
                    {item.label[lang]}
                  </span>
                  <span className={styles.cardBadge}>{item.badge[lang]}</span>
                </div>
                <p className={styles.cardDesc}>{item.description[lang]}</p>
              </button>
            );
          })}
        </div>

        {narrationMode === "custom" && canUseCustom && (
          <div className={styles.customHookBox}>
            <div className={styles.customHookMeta}>
              <span>
                {isSpanish
                  ? "Apertura o instrucción personalizada (Intro Hook):"
                  : "Custom opening hook or note (Intro Hook):"}
              </span>
              <span className={styles.hookCounter}>
                {customNarrationHook.length} / {policy.maxCustomHookLength}
              </span>
            </div>
            <input
              type="text"
              maxLength={policy.maxCustomHookLength}
              value={customNarrationHook}
              onChange={(e) => onCustomNarrationHookChange(e.target.value)}
              placeholder={
                isSpanish
                  ? "Ej. Empieza con una pregunta intrigante sobre el espacio..."
                  : "E.g. Start with an intriguing question about space..."
              }
              className={`${styles.customHookInput} ${
                errorField === "narrationStructure" ? styles.inputInvalid : ""
              }`}
            />

            <div className={styles.customHookMeta}>
              <span>
                {isSpanish
                  ? "Cierre o llamado a la acción personalizado (Outro CTA):"
                  : "Custom closing call to action (Outro CTA):"}
              </span>
              <span className={styles.hookCounter}>
                {customOutroCta.length} / {policy.maxCustomHookLength}
              </span>
            </div>
            <input
              type="text"
              maxLength={policy.maxCustomHookLength}
              value={customOutroCta}
              onChange={(e) => onCustomOutroCtaChange(e.target.value)}
              placeholder={
                isSpanish
                  ? "Ej. Guarda este video o visita nuestro enlace..."
                  : "E.g. Save this video or visit our link..."
              }
              className={`${styles.customHookInput} ${
                errorField === "narrationStructure" ? styles.inputInvalid : ""
              }`}
            />
          </div>
        )}
      </section>
    </div>
  );
}

export { WizardStep4 };
export default WizardStep4;
