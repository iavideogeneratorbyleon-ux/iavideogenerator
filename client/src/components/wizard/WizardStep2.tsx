import { useEffect, useRef, useState } from "react";
import { useTranslation } from "../../hooks/useTranslations";
import { InfoPopover } from "../ui/InfoPopover/InfoPopover";
import {
  type PresetOptionItem,
  type VisualFormatItem,
} from "./StudioLiteWorkspaceWizard";
import {
  getOptionAccessState,
  getPlanWizardPolicy,
  type PlanTier,
} from "./wizardPlanConfig";
import styles from "./WizardStep2.module.css";

export type WizardStep2ErrorField = "presetId" | "selectedFormatId" | null;

export interface CatalogFormatItem extends VisualFormatItem {
  trending?: boolean;
  isNew?: boolean;
  availableForPlan?: boolean;
}

interface WizardStep2Props {
  presets: PresetOptionItem[];
  presetId: string;
  selectedFormatId: string;
  planTier: PlanTier;
  formats: CatalogFormatItem[];
  errorField?: WizardStep2ErrorField;
  errorNonce?: number;
  onSelectPreset: (presetId: string) => void;
  onSelectFormat: (formatId: string) => void;
}

function Step2CardImage({
  id,
  label,
}: {
  id: string;
  label: string;
}) {
  const [hidden, setHidden] = useState(false);
  if (hidden) return null;

  return (
    <img
      src={`/images/wizard/formats/${id}.png`}
      alt={label}
      loading="lazy"
      onError={() => setHidden(true)}
      className={styles.cardImage}
    />
  );
}

function WizardStep2({
  presets,
  presetId,
  selectedFormatId,
  planTier,
  formats,
  errorField = null,
  errorNonce = 0,
  onSelectPreset,
  onSelectFormat,
}: WizardStep2Props) {
  const { language } = useTranslation();
  const isSpanish = language === "es";
  const lang = isSpanish ? "es" : "en";
  const policy = getPlanWizardPolicy(planTier);

  const presetSectionRef = useRef<HTMLElement | null>(null);
  const formatSectionRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!errorField) return;
    const targetEl =
      errorField === "presetId"
        ? presetSectionRef.current
        : formatSectionRef.current;

    targetEl?.scrollIntoView({
      behavior: "smooth",
      block: "center",
    });
  }, [errorField, errorNonce]);

  const uniquePresets = presets.filter(
    (item, idx, arr) =>
      item?.id && arr.findIndex((p) => p.id === item.id) === idx
  );

  const activePreset = uniquePresets.find((p) => p.id === presetId);
  const activeFormat = formats.find((f) => f.id === selectedFormatId);

  return (
    <div className={styles.stepStack}>
      <div className={styles.stepHeader}>
        <h2 className={styles.stepTitle}>
          {isSpanish
            ? "2. Preset Narrativo y Formato Visual"
            : "2. Narrative Preset & Visual Format"}
          <InfoPopover
            title={
              isSpanish
                ? "Preset y Formato Visual"
                : "Preset & Visual Format"
            }
            text={
              isSpanish
                ? "El preset guía el tono y ritmo del guion; el formato visual define el estilo gráfico de tus escenas."
                : "The preset shapes script tone and pacing; the visual format sets the graphic look of your scenes."
            }
          />
        </h2>
        <p className={styles.stepSubtitle}>
          {isSpanish
            ? "Elige el enfoque narrativo de tu video y el formato visual de las escenas."
            : "Choose the narrative preset for your video and the visual format for its scenes."}
        </p>
      </div>

      {/* Section 1: Narrative preset (compact text cards without images) */}
      <section
        key={
          errorField === "presetId" ? `preset-err-${errorNonce}` : "preset-ok"
        }
        ref={presetSectionRef}
        className={`${styles.sectionBlock} ${
          errorField === "presetId" ? styles.fieldErrorShake : ""
        }`}
      >
        <div className={styles.sectionHeader}>
          <h3 className={styles.sectionHeading}>
            {isSpanish ? "Preset narrativo" : "Narrative preset"}
            <InfoPopover
              title={
                isSpanish ? "Preset narrativo" : "Narrative preset"
              }
              text={
                isSpanish
                  ? "Ajusta la estructura narrativa (educativa, cinematográfica, historia, análisis, etc.)."
                  : "Tunes narrative structure (educational, cinematic, storytelling, reviews, and more)."
              }
            />
          </h3>
          {activePreset && (
            <span className={styles.sectionSelection}>
              {activePreset.label[lang]}
            </span>
          )}
        </div>

        <div className={styles.presetsGrid}>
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
                className={`${styles.presetCard} ${
                  isSelected ? styles.optionCardSelected : ""
                } ${!catalogAvailable ? styles.optionCardLocked : ""} ${
                  errorField === "presetId" ? styles.cardErrorBorder : ""
                }`}
              >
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
                  <p className={styles.presetDesc}>{preset.description[lang]}</p>
                )}
              </button>
            );
          })}
        </div>
      </section>

      {/* Section 2: Visual format */}
      <section
        key={
          errorField === "selectedFormatId"
            ? `format-err-${errorNonce}`
            : "format-ok"
        }
        ref={formatSectionRef}
        className={`${styles.sectionBlock} ${
          errorField === "selectedFormatId" ? styles.fieldErrorShake : ""
        }`}
      >
        <div className={styles.sectionHeader}>
          <h3 className={styles.sectionHeading}>
            {isSpanish ? "Formato visual" : "Visual format"}
            <InfoPopover
              title={isSpanish ? "Formato visual" : "Visual format"}
              text={
                isSpanish
                  ? "Define la estética visual base con la que se renderizarán los cuadros del video."
                  : "Defines the visual aesthetic used to render frames across your video."
              }
            />
          </h3>
          {activeFormat && (
            <span className={styles.sectionSelection}>
              {activeFormat.label[lang]}
            </span>
          )}
        </div>

        <div className={styles.formatsGrid}>
          {formats.map((fmt) => {
            const policyAccess = getOptionAccessState(
              policy.styleFormats,
              fmt.id,
              fmt.isPaidOnly
            );
            const catalogAvailable =
              typeof fmt.availableForPlan === "boolean"
                ? fmt.availableForPlan
                : true;
            const access = {
              enabled: policyAccess.enabled && catalogAvailable,
              locked: policyAccess.locked || !catalogAvailable,
            };
            const isSelected = selectedFormatId === fmt.id;
            const catalogTag = fmt.trending
              ? isSpanish
                ? "Tendencia"
                : "Trending"
              : fmt.isNew
              ? isSpanish
                ? "Nuevo"
                : "New"
              : null;

            return (
              <button
                key={fmt.id}
                type="button"
                disabled={!access.enabled}
                onClick={() => onSelectFormat(fmt.id)}
                className={`${styles.formatCard} ${
                  isSelected ? styles.optionCardSelected : ""
                } ${access.locked ? styles.optionCardLocked : ""} ${
                  errorField === "selectedFormatId" ? styles.cardErrorBorder : ""
                }`}
              >
                <Step2CardImage id={fmt.id} label={fmt.label[lang]} />
                <div className={styles.cardTopRow}>
                  <span className={styles.cardTitle}>
                    {access.locked ? "🔒 " : ""}
                    {fmt.label[lang]}
                  </span>
                  <span className={styles.cardBadge}>
                    {catalogTag || fmt.badge[lang]}
                  </span>
                </div>
                {fmt.description[lang] && (
                  <p className={styles.formatDesc}>{fmt.description[lang]}</p>
                )}
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}

export { WizardStep2 };
export default WizardStep2;