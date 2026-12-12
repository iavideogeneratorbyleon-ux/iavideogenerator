import { getCatalogText, getTranslations } from "../../i18n";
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
  presetLabels: { en: string; es: string };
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
  es: getTranslations('es').uiText.wizardStep4.helloThisIsAQuickSampleOf,
  en: getTranslations('en').uiText.wizardStep4.helloThisIsAQuickSampleOf,
};

const NARRATION_OPTIONS: Array<{
  id: WizardNarrationMode;
  badge: { en: string; es: string };
  label: { en: string; es: string };
  description: { en: string; es: string };
}> = [
  {
    id: "hook_and_cta",
    badge: { en: getTranslations('en').uiText.wizardStep4.standard, es: getTranslations('es').uiText.wizardStep4.standard },
    label: { en: getTranslations('en').uiText.wizardStep4.introHookOutroCta, es: getTranslations('es').uiText.wizardStep4.introHookOutroCta },
    description: {
      en: getTranslations('en').uiText.wizardStep4.opensWithAnAttentionHookDeliversThe,
      es: getTranslations('es').uiText.wizardStep4.opensWithAnAttentionHookDeliversThe,
    },
  },
  {
    id: "continuous",
    badge: { en: getTranslations('en').uiText.wizardStep4.flow, es: getTranslations('es').uiText.wizardStep4.flow },
    label: {
      en: getTranslations('en').uiText.wizardStep4.continuousNoHookCta,
      es: getTranslations('es').uiText.wizardStep4.continuousNoHookCta,
    },
    description: {
      en: getTranslations('en').uiText.wizardStep4.unbrokenNarrativeFlowWithoutIntroHookOr,
      es: getTranslations('es').uiText.wizardStep4.unbrokenNarrativeFlowWithoutIntroHookOr,
    },
  },
  {
    id: "custom",
    badge: { en: getTranslations('en').uiText.wizardStep4.plan, es: getTranslations('es').uiText.wizardStep4.plan },
    label: { en: getTranslations('en').uiText.wizardStep4.customHookOutroCta, es: getTranslations('es').uiText.wizardStep4.customHookOutroCta },
    description: {
      en: getTranslations('en').uiText.wizardStep4.specifyYourOwnOpeningHookAndClosing,
      es: getTranslations('es').uiText.wizardStep4.specifyYourOwnOpeningHookAndClosing,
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
    enTitle: getTranslations('en').uiText.wizardStep4.softHorizon,
    esTitle: getTranslations('es').uiText.wizardStep4.softHorizon,
    enMood: getTranslations('en').uiText.wizardStep4.warmAmbient,
    esMood: getTranslations('es').uiText.wizardStep4.warmAmbient,
    bpm: 78,
    durationSec: 45,
  },
  {
    suffix: "track_02",
    enTitle: getTranslations('en').uiText.wizardStep4.steadyMomentum,
    esTitle: getTranslations('es').uiText.wizardStep4.steadyMomentum,
    enMood: getTranslations('en').uiText.wizardStep4.gentlePulse,
    esMood: getTranslations('es').uiText.wizardStep4.gentlePulse,
    bpm: 96,
    durationSec: 40,
  },
  {
    suffix: "track_03",
    enTitle: getTranslations('en').uiText.wizardStep4.clearAscent,
    esTitle: getTranslations('es').uiText.wizardStep4.clearAscent,
    enMood: getTranslations('en').uiText.wizardStep4.upliftingClean,
    esMood: getTranslations('es').uiText.wizardStep4.upliftingClean,
    bpm: 108,
    durationSec: 50,
  },
  {
    suffix: "track_04",
    enTitle: getTranslations('en').uiText.wizardStep4.quietFocus,
    esTitle: getTranslations('es').uiText.wizardStep4.quietFocus,
    enMood: getTranslations('en').uiText.wizardStep4.minimalistUnderscore,
    esMood: getTranslations('es').uiText.wizardStep4.minimalistUnderscore,
    bpm: 84,
    durationSec: 42,
  },
  {
    suffix: "track_05",
    enTitle: getTranslations('en').uiText.wizardStep4.forwardMotion,
    esTitle: getTranslations('es').uiText.wizardStep4.forwardMotion,
    enMood: getTranslations('en').uiText.wizardStep4.modernRhythmic,
    esMood: getTranslations('es').uiText.wizardStep4.modernRhythmic,
    bpm: 116,
    durationSec: 38,
  },
  {
    suffix: "track_06",
    enTitle: getTranslations('en').uiText.wizardStep4.deepEchoes,
    esTitle: getTranslations('es').uiText.wizardStep4.deepEchoes,
    enMood: getTranslations('en').uiText.wizardStep4.cinematicAtmospheric,
    esMood: getTranslations('es').uiText.wizardStep4.cinematicAtmospheric,
    bpm: 72,
    durationSec: 48,
  },
];

function getFallbackTracksForPreset(presetId: string, labels: { en: string; es: string }): PresetMusicTrack[] {
  const normalizedPreset = (presetId || "default")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, "_");

  return MUSIC_ARCHETYPES.map((arch, idx) => ({
    key: `${normalizedPreset}_${String(idx + 1).padStart(2, "0")}`,
    title: {
      en: `${labels.en} · ${arch.enTitle}`,
      es: `${labels.es} · ${arch.esTitle}`,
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
  presetLabels,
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
  const {  language, t } = useTranslation();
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
            const moods = (opt.moods || []).slice(0, 2);
            const moodLabel = (locale: "en" | "es") =>
              moods.map((key) => getCatalogText(locale, "musicMoods", key, key)).join(" · ");

            return {
              key: opt.key || opt.id,
              title: opt.title || {
                en: opt.label || opt.key,
                es: opt.label || opt.key,
              },
              mood: opt.mood || {
                en: moodLabel("en") || arch.enMood,
                es: moodLabel("es") || arch.esMood,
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
        : getFallbackTracksForPreset(presetId, presetLabels);

    return {
      autoMixOption: {
        key: autoFromCatalog?.key || autoFromCatalog?.id || "auto_mix",
        label: t.uiText.musicControls.autoMix,
        description: t.uiText.musicControls.autoMixDescription,
      },
      presetTracks: mappedTracks,
      noMusicOption: {
        key: noneFromCatalog?.key || noneFromCatalog?.id || "none",
        label: t.uiText.musicControls.noMusic,
        description: t.uiText.musicControls.noMusicDescription,
      },
    };
  }, [musicOptions, presetId, presetLabels, t]);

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
                : SAMPLE_VOICE_TEXT[voiceItem.language];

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
                  t.uiText.wizardStep4.sampleForIsNotAvailableYet.replace('{0}', () => String(voiceItem.voiceName))
                );
              }
            );
          } catch {
            stopCurrentAudio();
            setPreviewingVoiceId(null);
            setAudioNotice(
              t.uiText.wizardStep4.sampleForIsNotAvailableYet.replace('{0}', () => String(voiceItem.voiceName))
            );
          }
        }
      );
    } catch {
      stopCurrentAudio();
      setPreviewingVoiceId(null);
      setAudioNotice(
        t.uiText.wizardStep4.sampleForIsNotAvailableYet.replace('{0}', () => String(voiceItem.voiceName))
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
        t.uiText.wizardStep4.previewForIsNotAvailableForThis.replace('{0}', () => String(track.title[language]))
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
            t.uiText.wizardStep4.trackReadyForRender.replace('{0}', () => String(track.title[language]))
          );
        }
      );
    } catch {
      stopCurrentAudio();
      setPreviewingMusicKey(null);
      setAudioNotice(
        t.uiText.wizardStep4.trackReadyForRender.replace('{0}', () => String(track.title[language]))
      );
    }
  };

  return (
    <div className={styles.stepStack}>
      <div>
        <h2 className={styles.stepTitle}>
          {t.uiText.wizardStep4.text4NarrationVoiceMusicStructure}
          <InfoPopover
            title={t.uiText.wizardStep4.audioStructure}
            text={
              t.uiText.wizardStep4.previewANarrationVoicePickPresetBackground
            }
          />
        </h2>
        <p className={styles.stepSubtitle}>
          {t.uiText.wizardStep4.chooseNarrationVoicePresetBackgroundMusicAnd}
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
            {t.uiText.wizardStep4.text1NarrationVoice}
            <InfoPopover
              title={t.uiText.wizardStep4.narrationVoice}
              text={
                t.uiText.wizardStep4.pickYourNarratorAndUseListenTo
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
              ? t.uiText.wizardStep4.trending
              : item.isNew
              ? t.uiText.wizardStep4.new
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
                      {getCatalogText(language, "voiceProfiles", item.profile, t.uiText.musicControls.voiceProfile)}
                    </span>
                  </div>
                  <span className={styles.tierBadge}>
                    {catalogTag ||
                      `${item.language.toUpperCase()} · ${
                        item.tier === "pro"
                          ? t.uiText.wizardStep4.plan
                          : t.uiText.wizardStep4.free
                      }`}
                  </span>
                </div>

                <div className={styles.voiceFooterRow}>
                  <span className={styles.voiceStatusText}>
                    {isPlaying
                      ? t.uiText.wizardStep4.playingSample
                      : isSelected
                      ? t.uiText.wizardStep4.selected
                      : t.uiText.wizardStep4.tapToSelect}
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
                      ? t.uiText.wizardStep4.stop
                      : t.uiText.wizardStep4.listen}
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
            {t.uiText.wizardStep4.text2BackgroundMusic6TracksPerPreset}
            <InfoPopover
              title={t.uiText.wizardStep4.backgroundMusic}
              text={
                t.uiText.wizardStep4.pickThePresetAutoMixGuidedBy
              }
            />
          </h3>
          <span className={styles.presetTag}>{presetLabels[lang]}</span>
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
                  (t.uiText.wizardStep4.presetAutoMix)}
              </span>
              <span className={styles.cardBadge}>{t.uiText.wizardStep4.auto}</span>
            </div>
            <p className={styles.cardDesc}>
              {autoMixOption.description ||
                (t.uiText.wizardStep4.dynamicallyPicksBasedOnScriptRecommendationAnd.replace('{0}', () => presetLabels[lang]))}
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
                      ? t.uiText.wizardStep4.selected2
                      : t.uiText.wizardStep4.track}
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
                      ? t.uiText.wizardStep4.stop
                      : t.uiText.wizardStep4.listen}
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
                {noMusicOption.label || (t.uiText.wizardStep4.noMusic)}
              </span>
              <span className={styles.cardBadge}>{t.uiText.wizardStep4.mute}</span>
            </div>
            <p className={styles.cardDesc}>
              {noMusicOption.description ||
                (t.uiText.wizardStep4.generateVideoWithoutBackgroundMusic)}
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
            {t.uiText.wizardStep4.text3NarrationStructure}
            <InfoPopover
              title={
                t.uiText.wizardStep4.narrationStructure
              }
              text={
                t.uiText.wizardStep4.controlsWhetherNarrationUsesAnIntroHook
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
                {t.uiText.wizardStep4.customOpeningHookOrNoteIntroHook}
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
                t.uiText.wizardStep4.eGStartWithAnIntriguingQuestion
              }
              className={`${styles.customHookInput} ${
                errorField === "narrationStructure" ? styles.inputInvalid : ""
              }`}
            />

            <div className={styles.customHookMeta}>
              <span>
                {t.uiText.wizardStep4.customClosingCallToActionOutroCta}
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
                t.uiText.wizardStep4.eGSaveThisVideoOrVisit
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
