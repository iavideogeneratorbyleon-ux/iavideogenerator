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

const DURATIONS: Array<{
  sec: AllowedDurationSec;
  scenesEs: string;
  scenesEn: string;
}> = [
  { sec: 30, scenesEs: "4–5 escenas", scenesEn: "4–5 scenes" },
  { sec: 60, scenesEs: "6–8 escenas", scenesEn: "6–8 scenes" },
  { sec: 90, scenesEs: "8–12 escenas", scenesEn: "8–12 scenes" },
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
    labelEs: "Vertical",
    labelEn: "Vertical",
    useEs: "Reels · TikTok · Shorts",
    useEn: "Reels · TikTok · Shorts",
  },
  {
    ratio: "1:1",
    labelEs: "Cuadrado",
    labelEn: "Square",
    useEs: "Feed · Social Posts",
    useEn: "Feed · Social Posts",
  },
  {
    ratio: "16:9",
    labelEs: "Horizontal",
    labelEn: "Landscape",
    useEs: "YouTube · Web · Pantalla",
    useEn: "YouTube · Web · Screen",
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
  onAspectRatioChange,
  onLockedScriptMode,
}: WizardStep1Props) {
  const { language } = useTranslation();
  const isSpanish = language === "es";
  const policy = getPlanWizardPolicy(planTier);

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

  const effectiveDurations = allowedDurationsSec?.length
    ? allowedDurationsSec
    : policy.allowedDurationsSec;

  const effectiveAspectRatios = allowedAspectRatios?.length
    ? allowedAspectRatios
    : policy.allowedAspectRatios;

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
              {isSpanish
                ? "1. Idea o Guion, Duración y Encuadre"
                : "1. Idea or Script, Duration & Aspect Ratio"}
              <InfoPopover
                title={
                  isSpanish ? "Idea o Guion" : "Idea or Script"
                }
                text={
                  isSpanish
                    ? "Escribe una idea breve para que la IA redacte la narración o pega un guion listo si tu plan lo permite."
                    : "Enter a short idea for AI narration or paste a ready script if your plan supports custom scripts."
                }
              />
            </h2>
            <p className={styles.stepSubtitle}>
              {isSpanish
                ? "Define tu idea o guion, la duración y el formato desde el inicio."
                : "Set your idea or script, duration, and framing right from the start."}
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
              {isSpanish ? "Guion propio" : "Custom Script"}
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
                ? isSpanish
                  ? "Pega o escribe aquí tu guion listo para narrar..."
                  : "Paste or write your ready-to-narrate script here..."
                : isSpanish
                ? "Ej. Explica cómo funcionan los agujeros negros en un tono claro y visual..."
                : "E.g. Explain how black holes work in a clear, engaging tone..."
            }
            aria-invalid={errorField === "prompt"}
            className={`${styles.promptTextarea} ${
              errorField === "prompt" ? styles.inputInvalid : ""
            }`}
          />

          <div className={styles.samplesRow}>
            <span className={styles.samplesLabel}>
              {isSpanish ? "Ideas:" : "Ideas:"}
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
            {isSpanish ? "Duración del video" : "Video duration"}
            <InfoPopover
              title={isSpanish ? "Duración estimada" : "Estimated duration"}
              text={
                isSpanish
                  ? "A mayor duración, el guion y las escenas tendrán más desarrollo y detalle."
                  : "Longer durations allow fuller script pacing and more scenes."
              }
            />
          </h3>
          <span className={styles.sectionHint}>
            {isSpanish
              ? `${durationSec}s · ${policy.defaultResolution}`
              : `${durationSec}s · ${policy.defaultResolution}`}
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
            {isSpanish ? "Aspect Ratio" : "Aspect Ratio"}
            <InfoPopover
              title={isSpanish ? "Proporción de pantalla" : "Screen aspect ratio"}
              text={
                isSpanish
                  ? "Elige 9:16 para videos verticales cortos, 1:1 para feed o 16:9 para formato horizontal."
                  : "Pick 9:16 for vertical short-form, 1:1 for social feeds, or 16:9 for widescreen."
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
              isSpanish
                ? `Vista previa de proporción ${aspectRatio}`
                : `Aspect ratio preview ${aspectRatio}`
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
                {isSpanish
                  ? `Lienzo ${aspectRatio} (${policy.defaultResolution})`
                  : `Canvas ${aspectRatio} (${policy.defaultResolution})`}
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