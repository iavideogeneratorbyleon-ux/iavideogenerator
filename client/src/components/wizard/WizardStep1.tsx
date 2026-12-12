import { getTranslations } from "../../i18n";
import { useEffect, useRef } from "react";
import { useTranslation } from "../../hooks/useTranslations";
import { InfoPopover } from "../ui/InfoPopover/InfoPopover";
import {
  getPlanWizardPolicy,
  type AllowedDurationSec,
  type PlanTier,
  type WizardInputMode,
} from "./wizardPlanConfig";
import { type WizardAspectRatio } from "./wizardStorage";
import styles from "./WizardStep1.module.css";

export type WizardStep1ErrorField = "prompt" | "durationSec" | "aspectRatio" | null;

interface WizardStep1Props {
  mode: WizardInputMode;
  prompt: string;
  durationSec: number;
  aspectRatio: WizardAspectRatio;
  planTier: PlanTier;
  allowedDurationsSec?: AllowedDurationSec[];
  allowedAspectRatios?: WizardAspectRatio[];
  errorField?: WizardStep1ErrorField;
  errorNonce?: number;
  onModeChange: (mode: WizardInputMode) => void;
  onPromptChange: (prompt: string) => void;
  policyOverride?: ReturnType<typeof getPlanWizardPolicy>;
  onDurationChange: (duration: AllowedDurationSec) => void;
  onAspectRatioChange: (ratio: WizardAspectRatio) => void;
  onLockedScriptMode?: () => void;
}

const SAMPLE_IDEAS: Array<{
  en: string;
  es: string;
  promptEn: string;
  promptEs: string;
}> = [
  {
    en: getTranslations('en').uiText.wizardStep1.spaceBlackHoles,
    es: getTranslations('es').uiText.wizardStep1.spaceBlackHoles,
    promptEn:
      getTranslations('en').uiText.wizardStep1.explainHowEventHorizonsAndGravityBend,
    promptEs:
      getTranslations('es').uiText.wizardStep1.explainHowEventHorizonsAndGravityBend,
  },
  {
    en: getTranslations('en').uiText.wizardStep1.smartHabits,
    es: getTranslations('es').uiText.wizardStep1.smartHabits,
    promptEn:
      getTranslations('en').uiText.wizardStep1.shareThreePracticalDailyHabitsThatImprove,
    promptEs:
      getTranslations('es').uiText.wizardStep1.shareThreePracticalDailyHabitsThatImprove,
  },
  {
    en: getTranslations('en').uiText.wizardStep1.historySnapshot,
    es: getTranslations('es').uiText.wizardStep1.historySnapshot,
    promptEn:
      getTranslations('en').uiText.wizardStep1.tellTheStoryOfAnOverlookedInvention,
    promptEs:
      getTranslations('es').uiText.wizardStep1.tellTheStoryOfAnOverlookedInvention,
  },
];

const DURATIONS: Array<{
  sec: AllowedDurationSec;
  scenesEs: string;
  scenesEn: string;
}> = [
  { sec: 30, scenesEs: getTranslations('es').uiText.wizardStep1.text45Scenes, scenesEn: getTranslations('en').uiText.wizardStep1.text45Scenes },
  { sec: 60, scenesEs: getTranslations('es').uiText.wizardStep1.text68Scenes, scenesEn: getTranslations('en').uiText.wizardStep1.text68Scenes },
  { sec: 90, scenesEs: getTranslations('es').uiText.wizardStep1.text812Scenes, scenesEn: getTranslations('en').uiText.wizardStep1.text812Scenes },
];

const ASPECT_RATIO_META: Array<{
  ratio: WizardAspectRatio;
  labelEs: string;
  labelEn: string;
  useEs: string;
  useEn: string;
}> = [
  {
    ratio: "9:16",
    labelEs: getTranslations('es').uiText.wizardStep1.vertical,
    labelEn: getTranslations('en').uiText.wizardStep1.vertical,
    useEs: getTranslations('es').uiText.wizardStep1.reelsTiktokShorts,
    useEn: getTranslations('en').uiText.wizardStep1.reelsTiktokShorts,
  },
  {
    ratio: "1:1",
    labelEs: getTranslations('es').uiText.wizardStep1.square,
    labelEn: getTranslations('en').uiText.wizardStep1.square,
    useEs: getTranslations('es').uiText.wizardStep1.feedSocialPosts,
    useEn: getTranslations('en').uiText.wizardStep1.feedSocialPosts,
  },
  {
    ratio: "16:9",
    labelEs: getTranslations('es').uiText.wizardStep1.landscape,
    labelEn: getTranslations('en').uiText.wizardStep1.landscape,
    useEs: getTranslations('es').uiText.wizardStep1.youtubeWebScreen,
    useEn: getTranslations('en').uiText.wizardStep1.youtubeWebScreen,
  },
];

function WizardStep1({
  mode,
  prompt,
  durationSec,
  aspectRatio,
  planTier,
  allowedDurationsSec,
  allowedAspectRatios,
  errorField = null,
  errorNonce = 0,
  onModeChange,
  onPromptChange,
  onDurationChange,
  policyOverride,
  onAspectRatioChange,
  onLockedScriptMode,
}: WizardStep1Props) {
  const {  language, t } = useTranslation();
  const isSpanish = language === "es";
  const policy = policyOverride ?? getPlanWizardPolicy(planTier);

  const promptSectionRef = useRef<HTMLDivElement | null>(null);
  const durationSectionRef = useRef<HTMLElement | null>(null);
  const aspectSectionRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!errorField) return;
    const targetEl =
      errorField === "prompt"
        ? promptSectionRef.current
        : errorField === "durationSec"
        ? durationSectionRef.current
        : aspectSectionRef.current;

    targetEl?.scrollIntoView({
      behavior: "smooth",
      block: "center",
    });
  }, [errorField, errorNonce]);

  const effectiveDurations = allowedDurationsSec ?? policy.allowedDurationsSec;
  const effectiveAspectRatios = allowedAspectRatios ?? policy.allowedAspectRatios;

  const activeRatioMeta =
    ASPECT_RATIO_META.find((item) => item.ratio === aspectRatio) ??
    ASPECT_RATIO_META[0];

  const handleScriptClick = () => {
    if (!policy.allowCustomScript) {
      onLockedScriptMode?.();
      return;
    }
    onModeChange("custom_script");
  };

  const frameClass =
    aspectRatio === "16:9"
      ? styles.frame16x9
      : aspectRatio === "1:1"
      ? styles.frame1x1
      : styles.frame9x16;

  return (
    <div className={styles.stepStack}>
      {/* ROW 1: Idea / Script + Quick Ideas */}
      <section className={styles.rowBlock}>
        <div className={styles.headerRow}>
          <div className={styles.headerCopy}>
            <h2 className={styles.stepTitle}>
              {t.uiText.wizardStep1.text1IdeaOrScriptDurationAspectRatio}
              <InfoPopover
                title={
                  t.uiText.wizardStep1.ideaOrScript
                }
                text={
                  t.uiText.wizardStep1.enterAShortIdeaForAiNarration
                }
              />
            </h2>
            <p className={styles.stepSubtitle}>
              {t.uiText.wizardStep1.setYourIdeaOrScriptDurationAnd}
            </p>
          </div>

          <div
            className={styles.modeToggleGroup}
            role="group"
            aria-label={t.uiText.wizardStep1.inputMode}
          >
            <button
              type="button"
              onClick={() => onModeChange("idea")}
              className={`${styles.modeBtn} ${
                mode === "idea" ? styles.modeBtnActive : ""
              }`}
            >
              {t.uiText.wizardStep1.quickIdea}
            </button>

            <button
              type="button"
              onClick={handleScriptClick}
              aria-disabled={!policy.allowCustomScript}
              className={`${styles.modeBtn} ${
                mode === "custom_script" ? styles.modeBtnActive : ""
              } ${!policy.allowCustomScript ? styles.modeBtnLocked : ""}`}
            >
              {t.uiText.wizardStep1.customScript}
              {!policy.allowCustomScript ? " 🔒" : ""}
            </button>
          </div>
        </div>

        <div
          key={errorField === "prompt" ? `prompt-err-${errorNonce}` : "prompt-ok"}
          ref={promptSectionRef}
          className={`${styles.inputSection} ${
            errorField === "prompt" ? styles.fieldErrorShake : ""
          }`}
        >
          <textarea
            value={prompt}
            onChange={(e) => onPromptChange(e.target.value)}
            placeholder={
              mode === "custom_script"
                ? t.uiText.wizardStep1.pasteOrWriteYourReadyToNarrate
                : t.uiText.wizardStep1.eGExplainHowBlackHolesWork
            }
            aria-invalid={errorField === "prompt"}
            className={`${styles.promptTextarea} ${
              errorField === "prompt" ? styles.inputInvalid : ""
            }`}
          />

          <div className={styles.samplesRow}>
            <span className={styles.samplesLabel}>
              {t.uiText.wizardStep1.ideas}
            </span>
            <div className={styles.samplesScroller}>
              {SAMPLE_IDEAS.map((sample) => (
                <button
                  key={sample.en}
                  type="button"
                  onClick={() =>
                    onPromptChange(
                      isSpanish ? sample.promptEs : sample.promptEn
                    )
                  }
                  className={styles.sampleChip}
                >
                  {isSpanish ? sample.es : sample.en}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ROW 2: Video Duration */}
      <section
        key={
          errorField === "durationSec"
            ? `duration-err-${errorNonce}`
            : "duration-ok"
        }
        ref={durationSectionRef}
        className={`${styles.rowBlock} ${
          errorField === "durationSec" ? styles.fieldErrorShake : ""
        }`}
      >
        <div className={styles.rowHeader}>
          <h3 className={styles.sectionHeading}>
            {t.uiText.wizardStep1.videoDuration}
            <InfoPopover
              title={t.uiText.wizardStep1.estimatedDuration}
              text={
                t.uiText.wizardStep1.longerDurationsAllowFullerScriptPacingAnd
              }
            />
          </h3>
          <span className={styles.sectionHint}>
            {t.uiText.wizardStep1.s.replace('{0}', () => String(durationSec)).replace('{1}', () => String(policy.defaultResolution))}
          </span>
        </div>

        <div className={styles.durationGrid}>
          {DURATIONS.map(({ sec, scenesEs, scenesEn }) => {
            const allowed = effectiveDurations.includes(sec);
            const isSelected = durationSec === sec;
            return (
              <button
                key={sec}
                type="button"
                disabled={!allowed}
                onClick={() => onDurationChange(sec)}
                className={`${styles.durationCard} ${
                  isSelected ? styles.cardSelected : ""
                } ${!allowed ? styles.cardLocked : ""} ${
                  errorField === "durationSec" ? styles.cardErrorBorder : ""
                }`}
              >
                <span className={styles.durationValue}>
                  {!allowed ? "🔒 " : ""}
                  {sec}s
                </span>
                <span className={styles.durationMeta}>
                  {isSpanish ? scenesEs : scenesEn}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* ROW 3: Aspect Ratio + Visual Format Frame Preview */}
      <section
        key={
          errorField === "aspectRatio"
            ? `aspect-err-${errorNonce}`
            : "aspect-ok"
        }
        ref={aspectSectionRef}
        className={`${styles.rowBlock} ${
          errorField === "aspectRatio" ? styles.fieldErrorShake : ""
        }`}
      >
        <div className={styles.rowHeader}>
          <h3 className={styles.sectionHeading}>
            {t.uiText.wizardStep1.aspectRatio}
            <InfoPopover
              title={t.uiText.wizardStep1.screenAspectRatio}
              text={
                t.uiText.wizardStep1.pick916ForVerticalShortForm
              }
            />
          </h3>
          <span className={styles.sectionHint}>
            {isSpanish
              ? `${activeRatioMeta.labelEs} · ${activeRatioMeta.useEs}`
              : `${activeRatioMeta.labelEn} · ${activeRatioMeta.useEn}`}
          </span>
        </div>

        <div className={styles.aspectLayout}>
          <div className={styles.aspectOptionsGrid}>
            {ASPECT_RATIO_META.map((item) => {
              const allowed = effectiveAspectRatios.includes(item.ratio);
              const isSelected = aspectRatio === item.ratio;
              return (
                <button
                  key={item.ratio}
                  type="button"
                  disabled={!allowed}
                  onClick={() => onAspectRatioChange(item.ratio)}
                  className={`${styles.aspectCard} ${
                    isSelected ? styles.cardSelected : ""
                  } ${!allowed ? styles.cardLocked : ""} ${
                    errorField === "aspectRatio" ? styles.cardErrorBorder : ""
                  }`}
                >
                  <div className={styles.aspectCardTop}>
                    <span className={styles.aspectRatioValue}>
                      {!allowed ? "🔒 " : ""}
                      {item.ratio}
                    </span>
                    <span className={styles.aspectTag}>
                      {isSpanish ? item.labelEs : item.labelEn}
                    </span>
                  </div>
                  <span className={styles.aspectUse}>
                    {isSpanish ? item.useEs : item.useEn}
                  </span>
                </button>
              );
            })}
          </div>

          <div
            className={styles.aspectStage}
            aria-label={
              t.uiText.wizardStep1.aspectRatioPreview.replace('{0}', () => String(aspectRatio))
            }
          >
            <div className={`${styles.previewFrame} ${frameClass}`}>
              <div className={styles.previewSafeZone}>
                <span className={styles.previewRatioBadge}>{aspectRatio}</span>
                <span className={styles.previewFormatLabel}>
                  {isSpanish
                    ? activeRatioMeta.labelEs
                    : activeRatioMeta.labelEn}
                </span>
              </div>
            </div>
            <div className={styles.previewStageMeta}>
              <span className={styles.previewStageTitle}>
                {t.uiText.wizardStep1.canvas.replace('{0}', () => String(aspectRatio)).replace('{1}', () => String(policy.defaultResolution))}
              </span>
              <span className={styles.previewStageSub}>
                {isSpanish ? activeRatioMeta.useEs : activeRatioMeta.useEn}
              </span>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

export { WizardStep1 };
export default WizardStep1;