import { useMemo } from "react";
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
  recommendedFormats?: string[];
}

interface WizardStep3Props {
  planTier: PlanTier;
  visualFormatId?: string;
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

const FORMAT_SUBTITLE_PRIORITY: Record<string, string[]> = {
  cinematic: ["auto", "cinema_clean", "editorial_serif", "minimal_caption"],
  reels_shorts: ["auto", "bold_pop", "karaoke_highlight", "clean_modern"],
  social_feed: ["auto", "bold_pop", "clean_modern", "boxed_pill"],
  documentary: ["auto", "editorial_serif", "cinema_clean", "minimal_caption"],
  educational: ["auto", "clean_modern", "boxed_pill", "minimal_caption"],
  corporate: ["auto", "clean_modern", "minimal_caption", "cinema_clean"],
  animation: ["auto", "bold_pop", "karaoke_highlight", "boxed_pill"],
};

function getCuratedSubtitleOptions(
  subtitleStyles: CatalogSubtitleStyleOption[],
  visualFormatId?: string,
  currentStyle?: string
): CatalogSubtitleStyleOption[] {
  const uniqueStyles = subtitleStyles.filter(
    (item, idx, arr) =>
      item?.id && arr.findIndex((s) => s.id === item.id) === idx
  );

  if (uniqueStyles.length <= 4) {
    return uniqueStyles;
  }

  const normalizedFormat = (visualFormatId || "").toLowerCase();
  const preferredIds =
    FORMAT_SUBTITLE_PRIORITY[normalizedFormat] ||
    uniqueStyles.filter((s) => !s.recommendedFormats?.length || s.recommendedFormats.includes(normalizedFormat)).map((s) => s.id);

  const picked: CatalogSubtitleStyleOption[] = [];

  for (const id of preferredIds) {
    const match = uniqueStyles.find((s) => s.id === id);
    if (match && !picked.some((p) => p.id === match.id)) {
      picked.push(match);
    }
    if (picked.length === 4) break;
  }

  for (const item of uniqueStyles) {
    if (picked.length === 4) break;
    if (!picked.some((p) => p.id === item.id)) {
      picked.push(item);
    }
  }

  if (currentStyle && !picked.some((p) => p.id === currentStyle)) {
    const selectedFromCatalog = uniqueStyles.find((s) => s.id === currentStyle);
    if (selectedFromCatalog) {
      picked[picked.length - 1] = selectedFromCatalog;
    }
  }

  return picked.slice(0, 4);
}

function WizardStep3({
  planTier,
  visualFormatId,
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

  const activeModeItem = activeMediaModes.find(
    (item) => item.id === effectiveMediaMode
  );

  const curatedSubtitles = useMemo(
    () =>
      getCuratedSubtitleOptions(
        subtitleStyles,
        visualFormatId,
        subtitleStyle
      ),
    [subtitleStyles, visualFormatId, subtitleStyle]
  );

  return (
    <div className={styles.stepStack}>
      <div className={styles.stepHeader}>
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

      <section className={styles.sectionBlock}>
        <div className={styles.sectionHeader}>
          <h3 className={styles.sectionHeading}>
            {isSpanish ? "Modo visual de escenas" : "Scene visual mode"}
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
      </section>

      <section className={styles.sectionBlock}>
        <div className={styles.sectionHeader}>
          <h3 className={styles.sectionHeading}>
            {isSpanish ? "Subtítulos en video" : "Video subtitles"}
          </h3>
          <span className={styles.sectionSelection}>
            {policy.allowSubtitles && subtitlesEnabled
              ? isSpanish
                ? "Activos"
                : "Enabled"
              : isSpanish
              ? "Desactivados"
              : "Off"}
          </span>
        </div>

        <div className={`${step4Styles.subtitlesCard} ${styles.subtitlesCompact}`}>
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
            <div className={styles.subtitleStylesBlock}>
              <div className={styles.subtitleHeaderRow}>
                <span className={styles.subtitleBlockLabel}>
                  {isSpanish
                    ? "Estilos recomendados para el formato"
                    : "Recommended styles for format"}
                </span>
                {!canChooseSubtitleStyle && (
                  <span className={styles.subtitleLockNote}>
                    {isSpanish ? "🔒 Plan superior" : "🔒 Higher plan"}
                  </span>
                )}
              </div>

              <div className={styles.subtitleCardsGrid}>
                {curatedSubtitles.map((styleItem) => {
                  const catalogAvailable =
                    typeof styleItem.availableForPlan === "boolean"
                      ? styleItem.availableForPlan
                      : true;
                  const isStyleAllowed =
                    catalogAvailable &&
                    (canChooseSubtitleStyle || styleItem.id === "auto");
                  const isSelected = subtitleStyle === styleItem.id;
                  const catalogTag = styleItem.trending
                    ? isSpanish
                      ? "Tendencia"
                      : "Trending"
                    : styleItem.isNew
                    ? isSpanish
                      ? "Nuevo"
                      : "New"
                    : styleItem.fontFamily;

                  return (
                    <button
                      key={styleItem.id}
                      type="button"
                      disabled={!isStyleAllowed}
                      onClick={() => {
                        if (isStyleAllowed) {
                          onSubtitleStyleChange(styleItem.id);
                        }
                      }}
                      className={`${styles.subtitleCard} ${
                        isSelected ? styles.subtitleCardSelected : ""
                      } ${!isStyleAllowed ? styles.optionCardLocked : ""}`}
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
