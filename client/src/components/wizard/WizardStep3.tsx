import { getTranslations } from "../../i18n";
import { useEffect, useMemo, useRef } from "react";
import { useTranslation } from "../../hooks/useTranslations";
import { InfoPopover } from "../ui/InfoPopover/InfoPopover";
import { getStudioLiteSubtitleOption, getStudioLiteSubtitleOptions, isStudioLiteSubtitleStyle } from "../../config/subtitleStyles";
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
  rgba?: number[];
  outlineRgba?: number[];
  boxRgba?: number[];
  showBox?: boolean;
  bottomRatio9x16?: number;
  bottomRatioDefault?: number;
}

interface WizardStep3Props {
  planTier: PlanTier;
  presetId?: string;
  presetLabel: string;
  visualFormatLabel?: string;
  mediaMode?: WizardMediaMode;
  mediaModeOptions?: CatalogMediaModeOption[];
  subtitlesEnabled: boolean;
  subtitleStyle: string;
  canChooseSubtitleStyle: boolean;
  errorField?: WizardStep3ErrorField;
  errorNonce?: number;
  onMediaModeChange?: (mode: WizardMediaMode) => void;
  onSubtitlesEnabledChange: (enabled: boolean) => void;
  onSubtitleStyleChange: (styleId: string) => void;
}

export const MEDIA_MODE_OPTIONS: CatalogMediaModeOption[] = [
  {
    id: "image_motion",
    badge: { en: getTranslations('en').uiText.wizardStep3.imageMotion, es: getTranslations('es').uiText.wizardStep3.imageMotion },
    label: { en: getTranslations('en').uiText.wizardStep3.imageCameraMotion, es: getTranslations('es').uiText.wizardStep3.imageCameraMotion },
    description: {
      en: getTranslations('en').uiText.wizardStep3.highDetailImagesWithSmoothCameraMotion,
      es: getTranslations('es').uiText.wizardStep3.highDetailImagesWithSmoothCameraMotion,
    },
    requiresPaidPlan: false,
  },
  {
    id: "motion",
    badge: { en: getTranslations('en').uiText.wizardStep3.motion, es: getTranslations('es').uiText.wizardStep3.motion },
    label: { en: getTranslations('en').uiText.wizardStep3.motionScenes, es: getTranslations('es').uiText.wizardStep3.motionScenes },
    description: {
      en: getTranslations('en').uiText.wizardStep3.animatedSceneMotionWithoutNativeClipAudio,
      es: getTranslations('es').uiText.wizardStep3.animatedSceneMotionWithoutNativeClipAudio,
    },
    requiresPaidPlan: true,
  },
  {
    id: "short_video_clips",
    badge: { en: getTranslations('en').uiText.wizardStep3.clips, es: getTranslations('es').uiText.wizardStep3.clips },
    label: { en: getTranslations('en').uiText.wizardStep3.shortVideoClipsOnly, es: getTranslations('es').uiText.wizardStep3.shortVideoClipsOnly },
    description: {
      en: getTranslations('en').uiText.wizardStep3.generatesShortVideoClipsPerSceneInstead,
      es: getTranslations('es').uiText.wizardStep3.generatesShortVideoClipsPerSceneInstead,
    },
    requiresPaidPlan: true,
  },
];

export const isMediaModeLockedForPlan = (
  modeId: WizardMediaMode,
  planKey: PlanTier | WizardPlanKey,
  catalogAvailable?: boolean
): boolean => {
  if (modeId === "short_video_clips" || catalogAvailable === false) return true;
  return planKey === "free_trial" && modeId !== "image_motion";
};

const NO_SUBTITLES_OPTION: CatalogSubtitleStyleOption = {
  id: "none",
  label: { en: getTranslations('en').uiText.wizardStep3.noSubtitles, es: getTranslations('es').uiText.wizardStep3.noSubtitles },
  description: {
    en: getTranslations('en').uiText.wizardStep3.renderTheVideoCleanlyWithoutBurningOn,
    es: getTranslations('es').uiText.wizardStep3.renderTheVideoCleanlyWithoutBurningOn,
  },
  fontFamily: "Inter",
};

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
  planTier,
  presetId = "default",
  presetLabel,
  visualFormatLabel,
  mediaMode,
  mediaModeOptions,
  subtitlesEnabled,
  subtitleStyle,
  canChooseSubtitleStyle,
  errorField = null,
  errorNonce = 0,
  onMediaModeChange,
  onSubtitlesEnabledChange,
  onSubtitleStyleChange,
}: WizardStep3Props) {
  const { language, t } = useTranslation();
  const lang = language;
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

  const presetStyleOptions = useMemo(() => getStudioLiteSubtitleOptions(presetId), [presetId]);
  const explicitStyle = isStudioLiteSubtitleStyle(subtitleStyle)
    ? getStudioLiteSubtitleOption(subtitleStyle)
    : null;
  const autoOption = { ...presetStyleOptions[0], id: "auto",
    label: { en: t.wizardContract.autoLabel, es: t.wizardContract.autoLabel },
    description: { en: t.wizardContract.autoDescription, es: t.wizardContract.autoDescription }
  };
  const subtitleChoices: CatalogSubtitleStyleOption[] = [
    autoOption,
    ...presetStyleOptions,
    ...(explicitStyle && !presetStyleOptions.some(({ id }) => id === explicitStyle.id)
      ? [explicitStyle]
      : []),
    NO_SUBTITLES_OPTION
  ];
  const activeSubtitleOption = !policy.allowSubtitles || !subtitlesEnabled || subtitleStyle === "none"
    ? NO_SUBTITLES_OPTION
    : explicitStyle ?? autoOption;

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
          {t.wizardContract.step3Text4}
          <InfoPopover
            title={t.wizardContract.step3Text5}
            text={
              t.wizardContract.step3Text6
            }
          />
        </h2>
        <p className={styles.stepSubtitle}>
          {t.wizardContract.step3Text7}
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
            const isLocked = isMediaModeLockedForPlan(
              item.id,
              planTier,
              item.availableForPlan
            );
            const isSelected = effectiveMediaMode === item.id && !isLocked;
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
                    {item.id === "short_video_clips" ? t.common.unavailable : catalogTag || item.badge[lang]}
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
            {t.wizardContract.step3Text13}
            <InfoPopover
              title={t.wizardContract.step3Text14}
              text={
                t.wizardContract.step3Text15
              }
            />
          </h3>
          <span className={styles.sectionSelection}>
            {policy.allowSubtitles && subtitlesEnabled && !isNoSubtitlesSelected
              ? activeSubtitleOption.label[lang]
              : t.wizardContract.step3Text16}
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
            {isNoSubtitlesSelected ? (
              <span className={styles.subtitlePreviewOff}>
                {t.wizardContract.step3Text18}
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
                {t.wizardContract.step3Text19}
              </span>
            )}
          </div>

          {policy.allowSubtitles && (
            <div className={styles.subtitleStylesBlock}>
              <div className={styles.subtitleHeaderRow}>
                <span className={styles.subtitleBlockLabel}>
                  {t.uiText.wizardStep3.subtitleOptions.replace('{0}', () => presetLabel)}
                </span>
                {!canChooseSubtitleStyle && (
                  <span className={styles.subtitleLockNote}>
                    {t.wizardContract.step3Text20}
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
                    ? t.wizardContract.step3Text21
                    : styleItem.trending
                    ? t.wizardContract.step3Text22
                    : styleItem.isNew
                    ? t.wizardContract.step3Text23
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