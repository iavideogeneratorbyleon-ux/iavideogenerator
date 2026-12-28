import { getTranslations } from "../../i18n";
import { useEffect, useRef, type CSSProperties } from "react";
import { useTranslation } from "../../hooks/useTranslations";
import { InfoPopover } from "../ui/InfoPopover/InfoPopover";
import {
  getStudioLiteSubtitleLabel, getStudioLiteSubtitlePreview, isStudioLiteSubtitleAvailable,
  STUDIO_LITE_SUBTITLE_CHOICES,
} from "../../config/subtitleStyles";
import {
  getWizardMediaModeIssue,
  type PlanTier,
  type WizardMediaMode,
} from "./wizardPlanConfig";
import step4Styles from "./WizardStep4.module.css";
import styles from "./WizardStep3.module.css";

export type WizardStep3ErrorField = "mediaMode" | "subtitleStyle" | null;

export interface CatalogMediaModeOption {
  id: WizardMediaMode;
  badge: { en: string; es: string };
  label: { en: string; es: string };
  description: { en: string; es: string };
  operationallyAvailable?: boolean;
  trending?: boolean;
  isNew?: boolean;
  availableForPlan?: boolean;
}

interface WizardStep3Props {
  section: "media" | "subtitles";
  planTier: PlanTier;
  presetId?: string;
  presetLabel: string;
  visualFormatLabel?: string;
  mediaMode?: string;
  mediaModeOptions?: CatalogMediaModeOption[];
  subtitlesEnabled: boolean;
  subtitleStyle: string;
  errorField?: WizardStep3ErrorField;
  errorNonce?: number;
  onMediaModeChange?: (mode: WizardMediaMode) => void;
  onSubtitleStyleChange: (styleId: string) => void;
}

export const MEDIA_MODE_OPTIONS: CatalogMediaModeOption[] = [
  {
    id: "static_only",
    badge: { en: getTranslations('en').uiText.wizardStep3.imageMotion, es: getTranslations('es').uiText.wizardStep3.imageMotion },
    label: { en: getTranslations('en').uiText.wizardStep3.imageCameraMotion, es: getTranslations('es').uiText.wizardStep3.imageCameraMotion },
    description: {
      en: getTranslations('en').uiText.wizardStep3.highDetailImagesWithSmoothCameraMotion,
      es: getTranslations('es').uiText.wizardStep3.highDetailImagesWithSmoothCameraMotion,
    },
  },
  {
    id: "motion_image",
    badge: { en: getTranslations('en').uiText.wizardStep3.motion, es: getTranslations('es').uiText.wizardStep3.motion },
    label: { en: getTranslations('en').uiText.wizardStep3.motionScenes, es: getTranslations('es').uiText.wizardStep3.motionScenes },
    description: {
      en: getTranslations('en').uiText.wizardStep3.animatedSceneMotionWithoutNativeClipAudio,
      es: getTranslations('es').uiText.wizardStep3.animatedSceneMotionWithoutNativeClipAudio,
    },
  },
  {
    id: "mixed",
    badge: { en: getTranslations('en').uiText.wizardStep3.hybrid, es: getTranslations('es').uiText.wizardStep3.hybrid },
    label: { en: getTranslations('en').uiText.wizardStep3.hybridMediaMix, es: getTranslations('es').uiText.wizardStep3.hybridMediaMix },
    description: {
      en: getTranslations('en').uiText.wizardStep3.hybridMediaDescription,
      es: getTranslations('es').uiText.wizardStep3.hybridMediaDescription,
    },
  },
  {
    id: "short_video_clips",
    badge: { en: getTranslations('en').uiText.wizardStep3.clips, es: getTranslations('es').uiText.wizardStep3.clips },
    label: { en: getTranslations('en').uiText.wizardStep3.shortVideoClipsOnly, es: getTranslations('es').uiText.wizardStep3.shortVideoClipsOnly },
    description: {
      en: getTranslations('en').uiText.wizardStep3.generatesShortVideoClipsPerSceneInstead,
      es: getTranslations('es').uiText.wizardStep3.generatesShortVideoClipsPerSceneInstead,
    },
  },
];

function rgbaToCss(
  rgba: number[] | undefined,
  fallbackCss: string
): string {
  if (!Array.isArray(rgba) || rgba.length < 3) return fallbackCss;
  const [r, g, b, a = 255] = rgba;
  const alpha =
    a > 1 ? Math.min(1, Math.max(0, a / 255)) : Math.min(1, Math.max(0, a));
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function WizardStep3({
  section,
  planTier,
  presetId = "default",
  presetLabel,
  visualFormatLabel,
  mediaMode,
  mediaModeOptions,
  subtitlesEnabled,
  subtitleStyle,
  errorField = null,
  errorNonce = 0,
  onMediaModeChange,
  onSubtitleStyleChange,
}: WizardStep3Props) {
  const { language, t } = useTranslation();
  const lang = language;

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

  const activeMediaModes = mediaModeOptions ?? MEDIA_MODE_OPTIONS;
  const activeModeItem = activeMediaModes.find(item => item.id === mediaMode);

  const selectedSubtitle = subtitlesEnabled ? subtitleStyle : "none";
  const subtitlePreview = getStudioLiteSubtitlePreview(selectedSubtitle, presetId);
  const previewStyle = subtitlePreview?.style;
  const subtitleText = t.uiText.wizardStep3;
  const sample = subtitleText.subtitleSampleWords.split(" ");
  const previewColor = rgbaToCss(previewStyle?.rgba, "currentColor");
  const previewAccent = rgbaToCss(subtitlePreview?.accent, previewColor);
  const previewOutline = rgbaToCss(previewStyle?.outlineRgba, "transparent");
  const previewBox = previewStyle?.showBox ? rgbaToCss(previewStyle.boxRgba, "transparent") : "transparent";

  return section === "media" ? (
    <div className={styles.stepStack}>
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
            {t.wizardContract.step3Text8}
            <InfoPopover
              title={t.wizardContract.step3Text9}
              text={
                t.wizardContract.step3Text10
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
            const issue = getWizardMediaModeIssue(item.id, planTier, item);
            const isLocked = issue !== null;
            const isSelected = mediaMode === item.id;
            const status = issue === "plan" ? t.uiText.wizardStep3.paidPlanRequired :
              issue === "unavailable" ? t.uiText.wizardStep3.temporarilyUnavailable : null;
            const catalogTag = item.trending
              ? t.wizardContract.step3Text11
              : item.isNew
              ? t.wizardContract.step3Text12
              : null;

            return (
              <button
                key={item.id}
                type="button"
                disabled={isLocked}
                aria-pressed={isSelected}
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
                    {status || catalogTag || item.badge[lang]}
                  </span>
                </div>
                <p className={styles.cardDesc}>{item.description[lang]}</p>
              </button>
            );
          })}
        </div>
      </section>

    </div>
  ) : (
    <div className={styles.stepStack}>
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
            {t.wizardContract.step3Text13}
            <InfoPopover
              title={t.wizardContract.step3Text14}
              text={
                t.wizardContract.step3Text15
              }
            />
          </h3>
          <span className={styles.sectionSelection}>
            {getStudioLiteSubtitleLabel(selectedSubtitle, lang)}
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
              {t.wizardContract.step3Text17} · {presetLabel}
              {visualFormatLabel ? ` · ${visualFormatLabel}` : ""}
            </span>
            {!subtitlePreview ? (
              <span className={styles.subtitlePreviewOff}>
                {selectedSubtitle === "none" ? t.wizardContract.step3Text18 : subtitleText.chooseSubtitleOption}
              </span>
            ) : (
              <>
                <span
                  className={styles.subtitlePreviewLine}
                  style={{
                    fontFamily: previewStyle?.fontFamily,
                    color: previewColor,
                    backgroundColor: previewBox,
                    padding: previewStyle?.showBox ? "0.28rem 0.65rem" : "0.15rem 0.35rem",
                    borderRadius: previewStyle?.showBox ? "0.45rem" : "0",
                    textShadow: `0 0 2px ${previewOutline}, 0 2px 6px ${previewOutline}`,
                    "--subtitle-preview-accent": previewAccent,
                  } as CSSProperties}
                >
                  {sample.map((word, index) => (
                    <span key={index} className={
                      subtitlePreview.treatment === "word" ? styles.timedPreviewWord :
                      subtitlePreview.treatment === "keyword" && index === 1 ? styles.previewKeyword : undefined
                    } style={{ animationDelay: `${index * 0.45}s` }}>{word}{index < sample.length - 1 ? " " : ""}</span>
                  ))}
                </span>
                {subtitlePreview.treatment === "word" && (
                  <span className={styles.subtitlePreviewCaption}>{subtitleText.previewSampleTiming}</span>
                )}
              </>
            )}
          </div>

          <div className={styles.subtitleStylesBlock}>
            <div className={styles.subtitleHeaderRow}>
              <span className={styles.subtitleBlockLabel}>
                {subtitleText.subtitleOptions.replace("{0}", () => presetLabel)}
              </span>
            </div>
            <div className={styles.subtitleCardsGrid}>
              {STUDIO_LITE_SUBTITLE_CHOICES.map(id => {
                const allowed = isStudioLiteSubtitleAvailable(id, planTier);
                const selected = selectedSubtitle === id;
                const option = subtitleText.subtitleChoices[id];
                return (
                  <button
                    key={id}
                    type="button"
                    disabled={!allowed}
                    aria-pressed={selected}
                    onClick={() => onSubtitleStyleChange(id)}
                    className={`${styles.subtitleCard} ${selected ? styles.subtitleCardSelected : ""} ${!allowed ? styles.optionCardLocked : ""}`}
                  >
                    <div className={styles.cardTitleRow}>
                      <span className={styles.cardTitle}>{option.label}</span>
                      {!allowed && <span className={styles.cardBadge}>{subtitleText.paidPlanRequired}</span>}
                    </div>
                    <p className={styles.cardDesc}>{option.description}</p>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

export { WizardStep3 };
export default WizardStep3;