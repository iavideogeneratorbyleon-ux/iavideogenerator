//WizardStep1
import { useState } from "react";
import { useTranslation } from "../../hooks/useTranslations";
import {
  getPlanWizardPolicy,
  type PlanTier,
  type WizardInputMode,
} from "./wizardPlanConfig";
import type { PresetOptionItem } from "./StudioLiteWorkspaceWizard";
import styles from "./WizardStep1.module.css";

interface WizardStep1Props {
  mode: WizardInputMode;
  prompt: string;
  presets: PresetOptionItem[];
  presetId: string;
  planTier: PlanTier;
  onModeChange: (mode: WizardInputMode) => void;
  onPromptChange: (prompt: string) => void;
  onSelectPreset: (presetId: string) => void;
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

function PresetCardImage({
  presetId,
  label,
}: {
  presetId: string;
  label: string;
}) {
  const [hidden, setHidden] = useState(false);
  if (hidden) return null;

  return (
    <img
      src={`/images/categories/${presetId}.png`}
      alt={label}
      loading="lazy"
      onError={() => setHidden(true)}
      className={styles.cardImage}
    />
  );
}

function WizardStep1({
  mode,
  prompt,
  presets,
  presetId,
  planTier,
  onModeChange,
  onPromptChange,
  onSelectPreset,
  onLockedScriptMode,
}: WizardStep1Props) {
  const { language } = useTranslation();
  const isSpanish = language === "es";
  const lang = isSpanish ? "es" : "en";
  const policy = getPlanWizardPolicy(planTier);

  const uniquePresets = presets.filter(
    (item, idx, arr) =>
      item?.id && arr.findIndex((p) => p.id === item.id) === idx
  );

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
              ? "1. Idea o Guion y Preset Narrativo"
              : "1. Idea or Script & Narrative Preset"}
          </h2>
          <p className={styles.stepSubtitle}>
            {isSpanish
              ? "Escribe tu concepto o guion y elige visualmente el preset."
              : "Write your concept or script and visually pick the preset."}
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

      <div className={styles.categorySection}>
        <h3 className={styles.sectionHeading}>
          {isSpanish ? "Preset narrativo" : "Narrative preset"}
        </h3>

        <div className={styles.categoryGrid}>
          {uniquePresets.map((preset) => {
            const catalogAvailable =
              typeof preset.availableForPlan === "boolean"
                ? preset.availableForPlan
                : !preset.isPaidOnly;
            const isSelected = presetId === preset.id;
            const catalogTag = preset.trending
              ? isSpanish
                ? "Tendencia"
                : "Trending"
              : preset.isNew
              ? isSpanish
                ? "Nuevo"
                : "New"
              : null;

            return (
              <button
                key={preset.id}
                type="button"
                disabled={!catalogAvailable}
                onClick={() => onSelectPreset(preset.id)}
                className={`${styles.categoryCard} ${
                  isSelected ? styles.categoryCardSelected : ""
                } ${!catalogAvailable ? styles.categoryCardLocked : ""}`}
              >
                <PresetCardImage
                  presetId={preset.id}
                  label={preset.label[lang]}
                />
                <div className={styles.cardTopRow}>
                  <span className={styles.cardTitle}>
                    {!catalogAvailable ? "🔒 " : ""}
                    {preset.label[lang]}
                  </span>
                  <span className={styles.cardBadge}>
                    {catalogTag || preset.badge[lang]}
                  </span>
                </div>
                {preset.description[lang] && (
                  <p className={styles.cardDesc}>{preset.description[lang]}</p>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export { WizardStep1 };
export default WizardStep1;
