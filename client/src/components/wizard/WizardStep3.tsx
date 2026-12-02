//WizardStep3
import { useTranslation } from '../../hooks/useTranslations';
import { type WizardAspectRatio } from './wizardStorage';
import {
  getPlanWizardPolicy,
  type AllowedDurationSec,
  type PlanTier,
  type WizardMediaMode,
  type WizardNarrationMode,
  type WizardPlanKey,
} from './wizardPlanConfig';
import styles from './WizardStep3.module.css';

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

interface WizardStep3Props {
  narrationMode: WizardNarrationMode;
  customNarrationHook: string;
  customOutroCta: string;
  aspectRatio: WizardAspectRatio;
  durationSec: number;
  planTier: PlanTier;
  mediaMode?: WizardMediaMode;
  mediaModeOptions?: CatalogMediaModeOption[];
  allowedDurationsSec?: AllowedDurationSec[];
  allowedAspectRatios?: WizardAspectRatio[];
  onNarrationModeChange: (mode: WizardNarrationMode) => void;
  onCustomNarrationHookChange: (hook: string) => void;
  onCustomOutroCtaChange: (cta: string) => void;
  onAspectRatioChange: (ratio: WizardAspectRatio) => void;
  onDurationChange: (duration: AllowedDurationSec) => void;
  onMediaModeChange?: (mode: WizardMediaMode) => void;
}

const NARRATION_OPTIONS: Array<{
  id: WizardNarrationMode;
  badge: { en: string; es: string };
  label: { en: string; es: string };
  description: { en: string; es: string };
}> = [
  {
    id: 'hook_and_cta',
    badge: { en: 'Standard', es: 'Estándar' },
    label: { en: 'Intro Hook & Outro CTA', es: 'Intro Hook y Outro CTA' },
    description: {
      en: 'Opens with an attention hook, delivers the core narrative, and closes with a call to action.',
      es: 'Abre con un gancho inicial, desarrolla el tema y cierra con un llamado a la acción.',
    },
  },
  {
    id: 'continuous',
    badge: { en: 'Flow', es: 'Continuo' },
    label: {
      en: 'Continuous (No Hook / CTA)',
      es: 'Narración Continua (sin Hook/CTA)',
    },
    description: {
      en: 'Unbroken narrative flow without intro hook or closing call to action.',
      es: 'Flujo narrativo corrido sin gancho de apertura ni cierre promocional.',
    },
  },
  {
    id: 'custom',
    badge: { en: 'Plan+', es: 'Plan+' },
    label: { en: 'Custom Hook / Outro CTA', es: 'Gancho / Outro CTA Custom' },
    description: {
      en: 'Specify your own opening hook and closing call to action within your plan character limit.',
      es: 'Define tu propia apertura y llamado a la acción final según el límite de tu plan.',
    },
  },
];

export const MEDIA_MODE_OPTIONS: CatalogMediaModeOption[] = [
  {
    id: 'image_motion',
    badge: { en: 'Image + Motion', es: 'Imagen + Paneo' },
    label: { en: 'Image + Camera Motion', es: 'Imagen con Movimiento' },
    description: {
      en: 'High-detail images with smooth camera motion.',
      es: 'Imágenes detalladas con movimiento fluido de cámara.',
    },
    requiresPaidPlan: false,
  },
  {
    id: 'motion',
    badge: { en: 'Motion', es: 'Movimiento' },
    label: { en: 'Motion Scenes', es: 'Escenas con Movimiento' },
    description: {
      en: 'Animated scene motion without native clip audio.',
      es: 'Escenas con movimiento sin audio nativo en los clips.',
    },
    requiresPaidPlan: true,
  },
  {
    id: 'short_video_clips',
    badge: { en: 'Clips', es: 'Clips Cortos' },
    label: { en: 'Short Video Clips Only', es: 'Solo Video Clips Cortos' },
    description: {
      en: 'Generates short video clips per scene instead of static or motion images.',
      es: 'Genera clips de video cortos por escena en lugar de imágenes estáticas o con movimiento.',
    },
    requiresPaidPlan: true,
  },
];

export const isMediaModeLockedForPlan = (
  modeId: WizardMediaMode,
  planKey: PlanTier | WizardPlanKey,
  catalogAvailable?: boolean
): boolean => {
  if (typeof catalogAvailable === 'boolean' && !catalogAvailable) {
    return true;
  }
  if (planKey !== 'free_trial') return false;
  return modeId !== 'image_motion';
};

const DURATIONS: AllowedDurationSec[] = [30, 60, 90];
const ASPECT_RATIOS: WizardAspectRatio[] = ['9:16', '1:1', '16:9'];

function WizardStep3({
  narrationMode,
  customNarrationHook,
  customOutroCta,
  aspectRatio,
  durationSec,
  planTier,
  mediaMode,
  mediaModeOptions,
  allowedDurationsSec,
  allowedAspectRatios,
  onNarrationModeChange,
  onCustomNarrationHookChange,
  onCustomOutroCtaChange,
  onAspectRatioChange,
  onDurationChange,
  onMediaModeChange,
}: WizardStep3Props) {
  const { language } = useTranslation();
  const isSpanish = language === 'es';
  const lang = isSpanish ? 'es' : 'en';
  const policy = getPlanWizardPolicy(planTier);

  const activeMediaModes = mediaModeOptions?.length
    ? mediaModeOptions
    : MEDIA_MODE_OPTIONS;

  const effectiveDurations = allowedDurationsSec?.length
    ? allowedDurationsSec
    : policy.allowedDurationsSec;

  const effectiveAspectRatios = allowedAspectRatios?.length
    ? allowedAspectRatios
    : policy.allowedAspectRatios;

  const effectiveMediaMode: WizardMediaMode =
    planTier === 'free_trial'
      ? 'image_motion'
      : mediaMode ?? 'image_motion';

  const canUseCustom =
    policy.allowedNarrationModes.includes('custom') &&
    policy.allowCustomNarrationHooks;

  const previewClass =
    aspectRatio === '16:9'
      ? styles.aspect16x9
      : aspectRatio === '1:1'
      ? styles.aspect1x1
      : styles.aspect9x16;

  return (
    <div className={styles.stepStack}>
      <div>
        <h2 className={styles.stepTitle}>
          {isSpanish
            ? '3. Narración, Tipo de Visual y Encuadre'
            : '3. Narration, Visual Mode & Framing'}
        </h2>
        <p className={styles.stepSubtitle}>
          {isSpanish
            ? 'Elige narración, tipo de recurso visual (incluyendo solo video clips cortos), duración y formato.'
            : 'Choose narration, visual mode (including short video clips only), duration, and aspect ratio.'}
        </p>
      </div>

      <div className={styles.sectionBlock}>
        <h3 className={styles.sectionHeading}>
          {isSpanish ? 'Estructura de narración' : 'Narration structure'}
        </h3>

        <div className={styles.narrationGrid}>
          {NARRATION_OPTIONS.map((item) => {
            const isCustomItem = item.id === 'custom';
            const isAllowed =
              policy.allowedNarrationModes.includes(item.id) &&
              (!isCustomItem || policy.allowCustomNarrationHooks);
            const isSelected = narrationMode === item.id;

            return (
              <button
                key={item.id}
                type="button"
                disabled={!isAllowed}
                onClick={() => onNarrationModeChange(item.id)}
                className={`${styles.optionCard} ${
                  isSelected ? styles.optionCardSelected : ''
                } ${!isAllowed ? styles.optionCardLocked : ''}`}
              >
                <div className={styles.cardTitleRow}>
                  <span className={styles.cardTitle}>
                    {!isAllowed ? '🔒 ' : ''}
                    {item.label[lang]}
                  </span>
                  <span className={styles.cardBadge}>{item.badge[lang]}</span>
                </div>
                <p className={styles.cardDesc}>{item.description[lang]}</p>
              </button>
            );
          })}
        </div>

        {narrationMode === 'custom' && canUseCustom && (
          <div className={styles.customHookBox}>
            <div className={styles.customHookMeta}>
              <span>
                {isSpanish
                  ? 'Apertura o instrucción personalizada (Intro Hook):'
                  : 'Custom opening hook or note (Intro Hook):'}
              </span>
              <span className={styles.hookCounter}>
                {customNarrationHook.length} / {policy.maxCustomHookLength}
              </span>
            </div>
            <input
              type="text"
              maxLength={policy.maxCustomHookLength}
              value={customNarrationHook}
              onChange={(e) => onCustomNarrationHookChange(e.target.value)}
              placeholder={
                isSpanish
                  ? 'Ej. Empieza con una pregunta intrigante sobre el espacio...'
                  : 'E.g. Start with an intriguing question about space...'
              }
              className={styles.customHookInput}
            />

            <div className={styles.customHookMeta}>
              <span>
                {isSpanish
                  ? 'Cierre o llamado a la acción personalizado (Outro CTA):'
                  : 'Custom closing call to action (Outro CTA):'}
              </span>
              <span className={styles.hookCounter}>
                {customOutroCta.length} / {policy.maxCustomHookLength}
              </span>
            </div>
            <input
              type="text"
              maxLength={policy.maxCustomHookLength}
              value={customOutroCta}
              onChange={(e) => onCustomOutroCtaChange(e.target.value)}
              placeholder={
                isSpanish
                  ? 'Ej. Guarda este video o visita nuestro enlace...'
                  : 'E.g. Save this video or visit our link...'
              }
              className={styles.customHookInput}
            />
          </div>
        )}
      </div>

      <div className={styles.sectionBlock}>
        <h3 className={styles.sectionHeading}>
          {isSpanish ? 'Modo visual de escenas' : 'Scene visual mode'}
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
                ? 'Tendencia'
                : 'Trending'
              : item.isNew
              ? isSpanish
                ? 'Nuevo'
                : 'New'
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
                  isSelected ? styles.optionCardSelected : ''
                } ${isLocked ? styles.optionCardLocked : ''}`}
              >
                <div className={styles.cardTitleRow}>
                  <span className={styles.cardTitle}>
                    {isLocked ? '🔒 ' : ''}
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

      <div className={styles.twoCols}>
        <div className={styles.sectionBlock}>
          <h3 className={styles.sectionHeading}>
            {isSpanish ? 'Duración del video' : 'Video duration'}
          </h3>
          <div className={styles.pillRow}>
            {DURATIONS.map((sec) => {
              const allowed = effectiveDurations.includes(sec);
              const isSelected = durationSec === sec;
              return (
                <button
                  key={sec}
                  type="button"
                  disabled={!allowed}
                  onClick={() => onDurationChange(sec)}
                  className={`${styles.pillBtn} ${
                    isSelected ? styles.pillBtnActive : ''
                  } ${!allowed ? styles.pillBtnLocked : ''}`}
                >
                  {!allowed ? '🔒 ' : ''}
                  {sec}s
                </button>
              );
            })}
          </div>
        </div>

        <div className={styles.sectionBlock}>
          <h3 className={styles.sectionHeading}>
            {isSpanish ? 'Relación de aspecto' : 'Aspect ratio'}
          </h3>
          <div className={styles.pillRow}>
            {ASPECT_RATIOS.map((ratio) => {
              const allowed = effectiveAspectRatios.includes(ratio);
              const isSelected = aspectRatio === ratio;
              return (
                <button
                  key={ratio}
                  type="button"
                  disabled={!allowed}
                  onClick={() => onAspectRatioChange(ratio)}
                  className={`${styles.pillBtn} ${
                    isSelected ? styles.pillBtnActive : ''
                  } ${!allowed ? styles.pillBtnLocked : ''}`}
                >
                  {!allowed ? '🔒 ' : ''}
                  {ratio}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div className={styles.previewStrip}>
        <div className={`${styles.aspectBox} ${previewClass}`} aria-hidden="true" />
        <div className={styles.previewCopy}>
          <span className={styles.previewTitle}>
            {isSpanish
              ? `Lienzo ${aspectRatio} · ${durationSec} segundos · Resolución ${policy.defaultResolution}`
              : `Canvas ${aspectRatio} · ${durationSec} seconds · ${policy.defaultResolution} resolution`}
          </span>
          <span className={styles.previewSub}>
            {isSpanish
              ? `Modo visual: ${
                  effectiveMediaMode === 'short_video_clips'
                    ? 'Solo video clips cortos'
                    : effectiveMediaMode === 'image_motion'
                    ? 'Imagen con movimiento'
                    : 'Escenas con movimiento'
                }`
              : `Visual mode: ${
                  effectiveMediaMode === 'short_video_clips'
                    ? 'Short video clips only'
                    : effectiveMediaMode === 'image_motion'
                    ? 'Image + camera motion'
                    : 'Motion scenes'
                }`}
          </span>
        </div>
      </div>
    </div>
  );
}

export { WizardStep3 };
export default WizardStep3;
