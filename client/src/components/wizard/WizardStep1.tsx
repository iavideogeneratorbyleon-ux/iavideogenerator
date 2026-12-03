//WizardStep1
import { useTranslation } from "../../hooks/useTranslations";
import {
  getPlanWizardPolicy,
  type AllowedDurationSec,
  type PlanTier,
  type WizardInputMode,
} from "./wizardPlanConfig";
import { type WizardAspectRatio } from "./wizardStorage";
import step3Styles from "./WizardStep3.module.css";
import styles from "./WizardStep1.module.css";

interface WizardStep1Props {
  mode: WizardInputMode;
  prompt: string;
  durationSec: number;
  aspectRatio: WizardAspectRatio;
  planTier: PlanTier;
  allowedDurationsSec?: AllowedDurationSec[];
  allowedAspectRatios?: WizardAspectRatio[];
  onModeChange: (mode: WizardInputMode) => void;
  onPromptChange: (prompt: string) => void;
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
    en: "Space & Black Holes",
    es: "Espacio y Agujeros Negros",
    promptEn:
      "Explain how event horizons and gravity bend light around a black hole in clear, engaging steps.",
    promptEs:
      "Explica de forma clara cómo el horizonte de sucesos y la gravedad desvían la luz cerca de un agujero negro.",
  },
  {
    en: "Smart Habits",
    es: "Hábitos Inteligentes",
    promptEn:
      "Share three practical daily habits that improve focus and energy without burnout.",
    promptEs:
      "Comparte tres hábitos diarios prácticos para mejorar el enfoque y la energía sin agotarte.",
  },
  {
    en: "History Snapshot",
    es: "Crónica Histórica",
    promptEn:
      "Tell the story of an overlooked invention that quietly transformed everyday life.",
    promptEs:
      "Cuenta la historia de un invento poco conocido que transformó la vida cotidiana.",
  },
];

const DURATIONS: AllowedDurationSec[] = [30, 60, 90];
const ASPECT_RATIOS: WizardAspectRatio[] = ["9:16", "1:1", "16:9"];

function WizardStep1({
  mode,
  prompt,
  durationSec,
  aspectRatio,
  planTier,
  allowedDurationsSec,
  allowedAspectRatios,
  onModeChange,
  onPromptChange,
  onDurationChange,
  onAspectRatioChange,
  onLockedScriptMode,
}: WizardStep1Props) {
  const { language } = useTranslation();
  const isSpanish = language === "es";
  const policy = getPlanWizardPolicy(planTier);

  const effectiveDurations = allowedDurationsSec?.length
    ? allowedDurationsSec
    : policy.allowedDurationsSec;

  const effectiveAspectRatios = allowedAspectRatios?.length
    ? allowedAspectRatios
    : policy.allowedAspectRatios;

  const handleScriptClick = () => {
    if (!policy.allowCustomScript) {
      onLockedScriptMode?.();
      return;
    }
    onModeChange("custom_script");
  };

  return (
    <div className={styles.stepStack}>
      <div className={styles.headerRow}>
        <div>
          <h2 className={styles.stepTitle}>
            {isSpanish
              ? "1. Idea o Guion, Duración y Encuadre"
              : "1. Idea or Script, Duration & Aspect Ratio"}
          </h2>
          <p className={styles.stepSubtitle}>
            {isSpanish
              ? "Define tu idea o guion, la duración del video y su relación de aspecto desde el inicio."
              : "Set your idea or script, video duration, and aspect ratio right from the start."}
          </p>
        </div>

        <div
          className={styles.modeToggleGroup}
          role="group"
          aria-label={isSpanish ? "Modo de entrada" : "Input mode"}
        >
          <button
            type="button"
            onClick={() => onModeChange("idea")}
            className={`${styles.modeBtn} ${
              mode === "idea" ? styles.modeBtnActive : ""
            }`}
          >
            {isSpanish ? "Idea rápida" : "Quick Idea"}
          </button>

          <button
            type="button"
            onClick={handleScriptClick}
            aria-disabled={!policy.allowCustomScript}
            className={`${styles.modeBtn} ${
              mode === "custom_script" ? styles.modeBtnActive : ""
            } ${!policy.allowCustomScript ? styles.modeBtnLocked : ""}`}
          >
            {isSpanish ? "Guion propio" : "Custom Script"}{" "}
            {!policy.allowCustomScript ? "🔒" : ""}
          </button>
        </div>
      </div>

      <div className={styles.inputSection}>
        <textarea
          value={prompt}
          onChange={(e) => onPromptChange(e.target.value)}
          placeholder={
            mode === "custom_script"
              ? isSpanish
                ? "Pega o escribe aquí tu guion listo para narrar..."
                : "Paste or write your ready-to-narrate script here..."
              : isSpanish
              ? "Ej. Explica cómo funcionan los agujeros negros en un tono claro y visual..."
              : "E.g. Explain how black holes work in a clear, engaging tone..."
          }
          className={styles.promptTextarea}
        />

        <div className={styles.samplesRow}>
          <span className={styles.samplesLabel}>
            {isSpanish ? "Ideas rápidas:" : "Quick ideas:"}
          </span>
          {SAMPLE_IDEAS.map((sample) => (
            <button
              key={sample.en}
              type="button"
              onClick={() =>
                onPromptChange(isSpanish ? sample.promptEs : sample.promptEn)
              }
              className={styles.sampleChip}
            >
              {isSpanish ? sample.es : sample.en}
            </button>
          ))}
        </div>
      </div>

      <div className={step3Styles.twoCols}>
        <div className={step3Styles.sectionBlock}>
          <h3 className={step3Styles.sectionHeading}>
            {isSpanish ? "Duración del video" : "Video duration"}
          </h3>
          <div className={step3Styles.pillRow}>
            {DURATIONS.map((sec) => {
              const allowed = effectiveDurations.includes(sec);
              const isSelected = durationSec === sec;
              return (
                <button
                  key={sec}
                  type="button"
                  disabled={!allowed}
                  onClick={() => onDurationChange(sec)}
                  className={`${step3Styles.pillBtn} ${
                    isSelected ? step3Styles.pillBtnActive : ""
                  } ${!allowed ? step3Styles.pillBtnLocked : ""}`}
                >
                  {!allowed ? "🔒 " : ""}
                  {sec}s
                </button>
              );
            })}
          </div>
        </div>

        <div className={step3Styles.sectionBlock}>
          <h3 className={step3Styles.sectionHeading}>
            {isSpanish ? "Aspect Ratio" : "Aspect Ratio"}
          </h3>
          <div className={step3Styles.pillRow}>
            {ASPECT_RATIOS.map((ratio) => {
              const allowed = effectiveAspectRatios.includes(ratio);
              const isSelected = aspectRatio === ratio;
              return (
                <button
                  key={ratio}
                  type="button"
                  disabled={!allowed}
                  onClick={() => onAspectRatioChange(ratio)}
                  className={`${step3Styles.pillBtn} ${
                    isSelected ? step3Styles.pillBtnActive : ""
                  } ${!allowed ? step3Styles.pillBtnLocked : ""}`}
                >
                  {!allowed ? "🔒 " : ""}
                  {ratio}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

export { WizardStep1 };
export default WizardStep1;
