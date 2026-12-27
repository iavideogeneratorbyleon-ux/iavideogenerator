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
import studioLiteNarrativePresets from "../../../../server/config/studioLiteNarrativePresets.json";
import styles from "./WizardStep2.module.css";

export type WizardStep2ErrorField = "presetId" | "selectedFormatId" | null;

export interface CatalogFormatItem extends VisualFormatItem {
  trending?: boolean;
  isNew?: boolean;
  availableForPlan?: boolean;
}

interface WizardStep2Props {
  section: "preset" | "format";
  presets: PresetOptionItem[];
  presetId: string;
  presetLabel: string;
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
  section,
  presets,
  presetId,
  presetLabel,
  selectedFormatId,
  planTier,
  formats,
  errorField = null,
  errorNonce = 0,
  onSelectPreset,
  onSelectFormat,
}: WizardStep2Props) {
  const {  language, t } = useTranslation();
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

  const presetsById = new Map(presets.map((preset) => [preset.id, preset]));
  const activeFormat = formats.find((f) => f.id === selectedFormatId);

  return section === "preset" ? (
    <div className={styles.stepStack}>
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
            {t.uiText.wizardStep2.narrativePreset}
            <InfoPopover
              title={
                t.uiText.wizardStep2.narrativePreset
              }
              text={
                t.uiText.wizardStep2.tunesNarrativeStructureEducationalCinematicStorytellingReviews
              }
            />
          </h3>
          <span className={styles.sectionSelection}>{presetLabel}</span>
        </div>

        <div className={styles.presetGroups}>
          {(Object.keys(studioLiteNarrativePresets) as Array<keyof typeof studioLiteNarrativePresets>).map((family) => {
            const options = studioLiteNarrativePresets[family].flatMap((id) => {
              const option = presetsById.get(id);
              return option ? [option] : [];
            });
            if (!options.length) return null;

            return (
              <div key={family}>
                <h4 className={styles.presetGroupHeading}>{t.wizardContract.presetFamilies[family]}</h4>
                <div className={styles.presetsGrid}>
                  {options.map((preset) => {
                    const catalogAvailable =
                      typeof preset.availableForPlan === "boolean"
                        ? preset.availableForPlan
                        : !preset.isPaidOnly;
                    const isSelected = presetId === preset.id;
                    const catalogTag = preset.trending
                      ? t.uiText.wizardStep2.trending
                      : preset.isNew
                      ? t.uiText.wizardStep2.new
                      : null;

                    return (
                      <button
                        key={preset.id}
                        type="button"
                        disabled={!catalogAvailable}
                        aria-pressed={isSelected}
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
              </div>
            );
          })}
        </div>
      </section>

    </div>
  ) : (
    <div className={styles.stepStack}>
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
            {t.uiText.wizardStep2.visualFormat}
            <InfoPopover
              title={t.uiText.wizardStep2.visualFormat}
              text={
                t.uiText.wizardStep2.definesTheVisualAestheticUsedToRender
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
              ? t.uiText.wizardStep2.trending
              : fmt.isNew
              ? t.uiText.wizardStep2.new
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