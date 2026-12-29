import { isProductionLanguage, type ProductionLanguage } from "../../types/common";
import { getCatalogText, getTranslations } from "../../i18n";
import { useEffect, useRef, useState, type MouseEvent } from "react";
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

export interface CatalogMusicOption {
  id: string;
  label: string;
  moods: string[];
  previewUrl: string | null;
}

export type MusicCatalogState =
  | { status: "catalogLoading" | "catalogFailed" | "catalogStale" }
  | { status: "confirmed"; tracks: CatalogMusicOption[]; manualLimit: number; recommendationAvailable: boolean };

interface WizardStep4Props {
  section: "audio" | "narration";
  voice: string;
  productionLanguage: ProductionLanguage;
  isCustomScript: boolean;
  onProductionLanguageChange: (language: ProductionLanguage) => void;
  narrationMode: string;
  scriptText: string;
  narrationIssue: "invalid" | "planUnavailable" | "requireOne" | "hookTooLong" | "ctaTooLong" | null;
  customNarrationHook: string;
  customOutroCta: string;
  presetLabels: { en: string; es: string };
  selectedMusicKey?: string;
  musicCatalog: MusicCatalogState;
  planTier: PlanTier;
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

function matchesScriptBoundary(script: string, line: string, atStart: boolean) {
  const comparable = (text: string) => text.normalize("NFC").replace(/\s+/g, " ").trim();
  const original = comparable(script);
  const text = comparable(line);
  return Boolean(text && (original === text ||
    (atStart ? original.startsWith(`${text} `) : original.endsWith(` ${text}`))));
}

function WizardStep4({
  section,
  voice,
  productionLanguage,
  isCustomScript,
  onProductionLanguageChange,
  narrationMode,
  scriptText,
  narrationIssue,
  customNarrationHook,
  customOutroCta,
  presetLabels,
  selectedMusicKey = "auto_mix",
  musicCatalog,
  planTier,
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
  const [pendingLanguage, setPendingLanguage] = useState<ProductionLanguage | null>(null);

  const stopCurrentAudio = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      audioRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      stopCurrentAudio();
    };
  }, []);

  const presetTracks = musicCatalog.status === "confirmed" ? musicCatalog.tracks : [];
  const canRecommendMusic = musicCatalog.status === "confirmed" && musicCatalog.recommendationAvailable;
  const musicText = t.uiText.musicControls;
  const musicStatus = musicCatalog.status !== "confirmed" ? musicText[musicCatalog.status]
    : !musicCatalog.recommendationAvailable && !presetTracks.length ? musicText.catalogUnavailable
    : selectedMusicKey !== "none" && (selectedMusicKey === "auto_mix"
      ? !canRecommendMusic : !presetTracks.some(track => track.id === selectedMusicKey))
      ? musicText.chooseAvailable : null;
  const narrationText = t.uiText.narrationControls;
  const canUseCustom = policy.allowedNarrationModes.includes("custom") && policy.allowCustomNarrationHooks;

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
      if (audioRef.current !== audio) return;
      stopCurrentAudio();
      onFinished();
    };
    audio.onerror = () => {
      if (audioRef.current !== audio) return;
      stopCurrentAudio();
      onFailed();
    };

    try {
      await audio.play();
    } catch {
      if (audioRef.current === audio) {
        stopCurrentAudio();
        onFailed();
      }
    }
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

    await playAudioFromSrc(staticPreviewUrl, () => setPreviewingVoiceId(null), () => {
      setPreviewingVoiceId(null);
      setAudioNotice(t.uiText.wizardStep4.sampleForIsNotAvailableYet.replace(
        "{0}", () => voiceItem.voiceName
      ));
    });
  };

  const handleToggleMusicPreview = async (
    track: CatalogMusicOption,
    e: MouseEvent<HTMLButtonElement>
  ) => {
    e.stopPropagation();
    setAudioNotice("");
    setPreviewingVoiceId(null);
    stopCurrentAudio();

    if (previewingMusicKey === track.id) {
      setPreviewingMusicKey(null);
      return;
    }

    const unavailable = () => {
      setPreviewingMusicKey(null);
      setAudioNotice(musicText.previewUnavailable.replace("{0}", () => track.label));
    };
    if (!track.previewUrl) {
      unavailable();
      return;
    }

    setPreviewingMusicKey(track.id);
    await playAudioFromSrc(track.previewUrl, () => setPreviewingMusicKey(null), unavailable);
  };

  return section === "audio" ? (
    <div className={styles.stepStack}>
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
            {t.uiText.wizardStep4.narrationVoice}
            <InfoPopover
              title={t.uiText.wizardStep4.narrationVoice}
              text={
                t.uiText.wizardStep4.pickYourNarratorAndUseListenTo
              }
            />
          </h3>
        </div>

        <div className={styles.productionLanguage}>
          <label>
            {t.uiText.wizardStep4.productionLanguage}
            <select value={pendingLanguage ?? productionLanguage} onChange={(event) => {
              const next = event.target.value;
              if (!isProductionLanguage(next)) return;
              if (next === productionLanguage) {
                setPendingLanguage(null);
              } else if (isCustomScript) {
                setPendingLanguage(next);
              } else {
                stopCurrentAudio();
                setPreviewingVoiceId(null);
                onProductionLanguageChange(next);
              }
            }}>
              <option value="en">{t.uiText.wizardStep4.productionEnglish}</option>
              <option value="es">{t.uiText.wizardStep4.productionSpanish}</option>
            </select>
          </label>
          {pendingLanguage && (
            <div>
              <p>{t.uiText.wizardStep4.confirmScriptLanguage}</p>
              <button type="button" onClick={() => {
                stopCurrentAudio();
                setPreviewingVoiceId(null);
                onProductionLanguageChange(pendingLanguage);
                setPendingLanguage(null);
              }}>{t.uiText.wizardStep4.confirmLanguage}</button>
              <button type="button" onClick={() => setPendingLanguage(null)}>
                {t.uiText.wizardStep4.keepLanguage}
              </button>
            </div>
          )}
        </div>
        <div className={styles.voiceGrid}>
          {voices.filter(item => item.language === productionLanguage).map((item) => {
            const planAllowsVoice =
              item.tier === "free" || policy.allowProVoices;
            const catalogAvailable = item.availableForPlan === true;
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

      {/* Background music */}
      <section
        key={errorField === "music" ? `music-err-${errorNonce}` : "music-ok"}
        ref={musicSectionRef}
        className={`${styles.sectionBlock} ${
          errorField === "music" ? styles.fieldErrorShake : ""
        }`}
      >
        <div className={styles.sectionHeaderRow}>
          <h3 className={styles.sectionHeading}>
            {t.uiText.wizardStep4.backgroundMusic}
            <InfoPopover
              title={t.uiText.wizardStep4.backgroundMusic}
              text={
                musicText.selectionHelp
              }
            />
          </h3>
          <span className={styles.presetTag}>{presetLabels[lang]}</span>
        </div>

        <div className={styles.musicGrid}>
          <button
            type="button"
            onClick={() => onMusicChange?.("auto_mix")}
            disabled={!canRecommendMusic}
            aria-pressed={selectedMusicKey === "auto_mix"}
            className={`${styles.musicCard} ${
              selectedMusicKey === "auto_mix"
                ? styles.musicCardSelected
                : ""
            } ${errorField === "music" ? styles.cardErrorBorder : ""}`}
          >
            <div className={styles.cardTitleRow}>
              <span className={styles.cardTitle}>
                {musicText.autoMix}
              </span>
              <span className={styles.cardBadge}>{t.uiText.wizardStep4.auto}</span>
            </div>
            <p className={styles.cardDesc}>
              {musicText.autoMixDescription}
            </p>
          </button>

          {presetTracks.map((track) => {
            const isSelected = selectedMusicKey === track.id;
            const isPlaying = previewingMusicKey === track.id;
            const moods = track.moods.map(key => getCatalogText(lang, "musicMoods", key, ""))
              .filter(Boolean).slice(0, 2).join(" · ");

            return (
              <div
                key={track.id}
                role="button"
                tabIndex={0}
                aria-pressed={isSelected}
                onClick={() => onMusicChange?.(track.id)}
                onKeyDown={(e) => {
                  if (e.target === e.currentTarget && (e.key === "Enter" || e.key === " ")) {
                    e.preventDefault();
                    onMusicChange?.(track.id);
                  }
                }}
                className={`${styles.musicCard} ${
                  isSelected ? styles.musicCardSelected : ""
                } ${errorField === "music" ? styles.cardErrorBorder : ""}`}
              >
                <div className={styles.cardTitleRow}>
                  <span className={styles.cardTitle}>{track.label}</span>
                  <span className={styles.cardBadge}>
                    {t.uiText.wizardStep4.track}
                  </span>
                </div>
                {moods && <p className={styles.cardDesc}>{moods}</p>}
                <div className={styles.musicCardFooter}>
                  <span className={styles.musicStateLabel}>
                    {isSelected
                      ? t.uiText.wizardStep4.selected2
                      : t.uiText.wizardStep4.track}
                  </span>
                  <button
                    type="button"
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
            onClick={() => onMusicChange?.("none")}
            aria-pressed={selectedMusicKey === "none"}
            className={`${styles.musicCard} ${
              selectedMusicKey === "none"
                ? styles.musicCardSelected
                : ""
            } ${errorField === "music" ? styles.cardErrorBorder : ""}`}
          >
            <div className={styles.cardTitleRow}>
              <span className={styles.cardTitle}>
                {musicText.noMusic}
              </span>
              <span className={styles.cardBadge}>{t.uiText.wizardStep4.mute}</span>
            </div>
            <p className={styles.cardDesc}>
              {musicText.noMusicDescription}
            </p>
          </button>
        </div>

        {musicStatus && <p className={styles.styleNote} role="status">{musicStatus}</p>}
        {musicCatalog.status === "confirmed" && presetTracks.length < musicCatalog.manualLimit && (
          <p className={styles.styleNote}>{musicText.limitedTracks
            .replace("{0}", String(presetTracks.length)).replace("{1}", String(musicCatalog.manualLimit))}</p>
        )}
        {audioNotice && (
          <p className={styles.styleNote} role="status">
            {audioNotice}
          </p>
        )}
      </section>

    </div>
  ) : (
    <div className={styles.stepStack}>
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
            {t.uiText.wizardStep4.narrationStructure}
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
                aria-pressed={isSelected}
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

        {narrationIssue && <p className={styles.styleNote} role="status">{narrationText[narrationIssue]}</p>}
        {narrationMode === "custom" && (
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
              readOnly={!canUseCustom}
              value={customNarrationHook}
              onChange={(e) => onCustomNarrationHookChange(e.target.value)}
              placeholder={
                t.uiText.wizardStep4.eGStartWithAnIntriguingQuestion
              }
              className={`${styles.customHookInput} ${
                errorField === "narrationStructure" ? styles.inputInvalid : ""
              }`}
            />

            {isCustomScript && matchesScriptBoundary(scriptText, customNarrationHook, true) &&
              <p className={styles.styleNote}>{narrationText.hookExists}</p>}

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
              readOnly={!canUseCustom}
              value={customOutroCta}
              onChange={(e) => onCustomOutroCtaChange(e.target.value)}
              placeholder={
                t.uiText.wizardStep4.eGSaveThisVideoOrVisit
              }
              className={`${styles.customHookInput} ${
                errorField === "narrationStructure" ? styles.inputInvalid : ""
              }`}
            />
            {isCustomScript && matchesScriptBoundary(scriptText, customOutroCta, false) &&
              <p className={styles.styleNote}>{narrationText.ctaExists}</p>}
          </div>
        )}
      </section>
    </div>
  );
}

export { WizardStep4 };
export default WizardStep4;
