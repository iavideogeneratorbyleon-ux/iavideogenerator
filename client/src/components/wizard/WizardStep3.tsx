//WizardStep3
import { useTranslation } from "../../hooks/useTranslations";
import { type SubtitleStyleOptionItem } from "./StudioLiteWorkspaceWizard";
import {
  getPlanWizardPolicy,
  type PlanTier,
  type WizardMediaMode,
  type WizardPlanKey,
} from "./wizardPlanConfig";
import step4Styles from "./WizardStep4.module.css";
import styles from "./WizardStep3.module.css";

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
}

interface WizardStep3Props {
  planTier: PlanTier;
  mediaMode?: WizardMediaMode;
  mediaModeOptions?: CatalogMediaModeOption[];
  subtitlesEnabled: boolean;
  subtitleStyle: string;
  canChooseSubtitleStyle: boolean;
  subtitleStyles: CatalogSubtitleStyleOption[];
  onMediaModeChange?: (mode: WizardMediaMode) => void;
  onSubtitlesEnabledChange: (enabled: boolean) => void;
  onSubtitleStyleChange: (styleId: string) => void;
}

export const MEDIA_MODE_OPTIONS: CatalogMediaModeOption[] = [
  {
    id: "image_motion",
    badge: { en: "Image + Motion", es: "Imagen + Paneo" },
    label: { en: "Image + Camera Motion", es: "Imagen con Movimiento" },
    description: {
      en: "High-detail images with smooth camera motion.",
      es: "Imágenes detalladas con movimiento fluido de cámara.",
    },
    requiresPaidPlan: false,
  },
  {
    id: "motion",
    badge: { en: "Motion", es: "Movimiento" },
    label: { en: "Motion Scenes", es: "Escenas con Movimiento" },
    description: {
      en: "Animated scene motion without native clip audio.",
      es: "Escenas con movimiento sin audio nativo en los clips.",
    },
    requiresPaidPlan: true,
  },
  {
    id: "short_video_clips",
    badge: { en: "Clips", es: "Clips Cortos" },
    label: { en: "Short Video Clips Only", es: "Solo Video Clips Cortos" },
    description: {
      en: "Generates short video clips per scene instead of static or motion images.",
      es: "Genera clips de video cortos por escena en lugar de imágenes estáticas o con movimiento.",
    },
    requiresPaidPlan: true,
  },
];

export const isMediaModeLockedForPlan = (
  modeId: WizardMediaMode,
  planKey: PlanTier | WizardPlanKey,
  catalogAvailable?: boolean
): boolean => {
  if (typeof catalogAvailable === "boolean" && !catalogAvailable) {
    return true;
  }
  if (planKey !== "free_trial") return false;
  return modeId !== "image_motion";
};

function WizardStep3({
  planTier,
  mediaMode,
  mediaModeOptions,
  subtitlesEnabled,
  subtitleStyle,
  canChooseSubtitleStyle,
  subtitleStyles,
  onMediaModeChange,
  onSubtitlesEnabledChange,
  onSubtitleStyleChange,
}: WizardStep3Props) {
  const { language } = useTranslation();
  const isSpanish = language === "es";
  const lang = isSpanish ? "es" : "en";
  const policy = getPlanWizardPolicy(planTier);

  const activeMediaModes = mediaModeOptions?.length
    ? mediaModeOptions
    : MEDIA_MODE_OPTIONS;

  const effectiveMediaMode: WizardMediaMode =
    planTier === "free_trial"
      ? "image_motion"
      : mediaMode ?? "image_motion";

  return (
    <div className={styles.stepStack}>
      <div>
        <h2 className={styles.stepTitle}>
          {isSpanish
            ? "3. Modo Visual de Escenas y Subtítulos"
            : "3. Scene Visual Mode & Video Subtitles"}
        </h2>
        <p className={styles.stepSubtitle}>
          {isSpanish
            ? "Define cómo se animan las escenas y configura los subtítulos del video."
            : "Define how scenes animate and configure your video subtitles."}
        </p>
      </div>

      <div className={styles.sectionBlock}>
        <h3 className={styles.sectionHeading}>
          {isSpanish ? "Modo visual de escenas" : "Scene visual mode"}
        </h3>

        <div className={styles.narrationGrid}>
          {activeMediaModes.map((item) => {
            const isLocked = isMediaModeLockedForPlan(
              item.id,
              planTier,
              item.availableForPlan
            );
            const isSelected = effectiveMediaMode === item.id && !isLocked;
            const catalogTag = item.trending
              ? isSpanish
                ? "Tendencia"
                : "Trending"
              : item.isNew
              ? isSpanish
                ? "Nuevo"
                : "New"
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
                } ${isLocked ? styles.optionCardLocked : ""}`}
              >
                <div className={styles.cardTitleRow}>
                  <span className={styles.cardTitle}>
                    {isLocked ? "🔒 " : ""}
                    {item.label[lang]}
                  </span>
                  <span className={styles.cardBadge}>
                    {catalogTag || item.badge[lang]}
                  </span>
                </div>
                <p className={styles.cardDesc}>{item.description[lang]}</p>
              </button>
            );
          })}
        </div>
      </div>

      <div className={styles.sectionBlock}>
        <h3 className={styles.sectionHeading}>
          {isSpanish ? "Subtítulos en video" : "Video subtitles"}
        </h3>

        <div className={step4Styles.subtitlesCard}>
          <label className={step4Styles.toggleRow}>
            <div>
              <span className={step4Styles.toggleTitle}>
                {isSpanish
                  ? "Activar subtítulos generados"
                  : "Enable generated subtitles"}
              </span>
              <p className={step4Styles.toggleDesc}>
                {policy.allowSubtitles
                  ? isSpanish
                    ? "Sincroniza subtítulos con la narración del video."
                    : "Sync subtitles with your video narration."
                  : isSpanish
                  ? "Tu plan actual no incluye subtítulos."
                  : "Your current plan does not include subtitles."}
              </p>
            </div>
            <input
              type="checkbox"
              disabled={!policy.allowSubtitles}
              checked={policy.allowSubtitles && subtitlesEnabled}
              onChange={(e) => onSubtitlesEnabledChange(e.target.checked)}
              className={step4Styles.toggleCheckbox}
            />
          </label>

          {policy.allowSubtitles && subtitlesEnabled && (
            <>
              <select
                value={subtitleStyle}
                disabled={!canChooseSubtitleStyle}
                onChange={(e) => onSubtitleStyleChange(e.target.value)}
                className={step4Styles.styleSelect}
              >
                {subtitleStyles.map((styleItem) => {
                  const catalogAvailable =
                    typeof styleItem.availableForPlan === "boolean"
                      ? styleItem.availableForPlan
                      : true;
                  const catalogTag = styleItem.trending
                    ? isSpanish
                      ? " [Tendencia]"
                      : " [Trending]"
                    : styleItem.isNew
                    ? isSpanish
                      ? " [Nuevo]"
                      : " [New]"
                    : "";

                  return (
                    <option
                      key={styleItem.id}
                      value={styleItem.id}
                      disabled={
                        !catalogAvailable ||
                        (!canChooseSubtitleStyle && styleItem.id !== "auto")
                      }
                    >
                      {styleItem.label[lang]} ({styleItem.fontFamily}){catalogTag}
                    </option>
                  );
                })}
              </select>

              <p className={step4Styles.styleNote}>
                {canChooseSubtitleStyle
                  ? isSpanish
                    ? 'Selecciona un estilo tipográfico o usa "Según Preset (Automático)".'
                    : 'Choose a subtitle typography style or use "Match Preset Style".'
                  : isSpanish
                  ? "🔒 La selección manual de estilo de subtítulos requiere un plan superior."
                  : "🔒 Manual subtitle style selection requires a higher plan."}
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export { WizardStep3 };
export default WizardStep3;
